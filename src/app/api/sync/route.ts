import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { NextRequest, NextResponse } from 'next/server';
import { extractVerifiedSyncOwner } from '@/core/security/auth';
import {
  isSafeImageDataUrl,
  MAX_JSON_IMPORT_BYTES,
  sanitizeImportedProject,
} from '@/core/security/validation';
import type { CharacterProfile, Project } from '@/core/types';

interface SyncVaultPayload {
  projects: Project[];
  characters: CharacterProfile[];
  updatedAt: string;
}

const SYNC_ROOT = path.join(os.tmpdir(), 'chatforge-cloud-sync');

function getOwnerFilePath(ownerHash: string): string {
  // ownerHash is strictly 64 hex chars from sha256 -> immune to path traversal
  if (!/^[a-f0-9]{64}$/.test(ownerHash)) {
    throw new Error('Invalid owner namespace.');
  }
  fs.mkdirSync(SYNC_ROOT, { recursive: true, mode: 0o700 });
  return path.join(SYNC_ROOT, `${ownerHash}.json`);
}

function readVault(ownerHash: string): SyncVaultPayload {
  const filePath = getOwnerFilePath(ownerHash);
  if (!fs.existsSync(filePath)) {
    return { projects: [], characters: [], updatedAt: new Date(0).toISOString() };
  }
  const raw = fs.readFileSync(filePath, 'utf8');
  return JSON.parse(raw) as SyncVaultPayload;
}

function writeVault(ownerHash: string, vault: SyncVaultPayload): void {
  const filePath = getOwnerFilePath(ownerHash);
  fs.writeFileSync(filePath, JSON.stringify(vault), { encoding: 'utf8', mode: 0o600 });
}

function sanitizeCharacterProfile(raw: unknown): CharacterProfile | null {
  if (!raw || typeof raw !== 'object') return null;
  const c = raw as Partial<CharacterProfile>;
  if (typeof c.id !== 'string' || !c.id.trim() || typeof c.displayName !== 'string' || !c.displayName.trim()) {
    return null;
  }
  const role: CharacterProfile['preferredRole'] =
    c.preferredRole === 'self' || c.preferredRole === 'group_member'
      ? c.preferredRole
      : 'contact';
  const colorHex =
    typeof c.colorHex === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(c.colorHex)
      ? c.colorHex
      : '#4F46E5';
  const now = new Date().toISOString();
  return {
    id: c.id.trim().slice(0, 80),
    characterName: (typeof c.characterName === 'string' && c.characterName.trim()
      ? c.characterName
      : c.displayName
    )
      .trim()
      .slice(0, 80),
    displayName: c.displayName.trim().slice(0, 80),
    username: typeof c.username === 'string' ? c.username.trim().slice(0, 60) : undefined,
    avatarDataUrl: isSafeImageDataUrl(c.avatarDataUrl) ? c.avatarDataUrl : undefined,
    description: typeof c.description === 'string' ? c.description.trim().slice(0, 300) : undefined,
    preferredRole: role,
    colorHex,
    createdAt: typeof c.createdAt === 'string' ? c.createdAt : now,
    updatedAt: typeof c.updatedAt === 'string' ? c.updatedAt : now,
  };
}

export async function GET(req: NextRequest) {
  const owner = extractVerifiedSyncOwner(req);
  if (!owner) {
    return NextResponse.json(
      { error: 'Unauthorized: sign in to an account or provide a valid Bearer sync key (>= 24 chars).' },
      { status: 401 }
    );
  }
  const vault = readVault(owner.ownerHash);
  return NextResponse.json({
    ...vault,
    authMode: owner.authMode,
    user: owner.user,
  });
}

export async function POST(req: NextRequest) {
  const owner = extractVerifiedSyncOwner(req);
  if (!owner) {
    return NextResponse.json(
      { error: 'Unauthorized: sign in to an account or provide a valid Bearer sync key (>= 24 chars).' },
      { status: 401 }
    );
  }

  let rawText = '';
  try {
    rawText = await req.text();
  } catch {
    return NextResponse.json({ error: 'Unable to read request body.' }, { status: 400 });
  }

  if (Buffer.byteLength(rawText, 'utf8') > MAX_JSON_IMPORT_BYTES * 8) {
    return NextResponse.json({ error: 'Sync payload exceeds maximum size.' }, { status: 413 });
  }

  let body: { projects?: unknown[]; characters?: unknown[] };
  try {
    body = JSON.parse(rawText) as { projects?: unknown[]; characters?: unknown[] };
  } catch {
    return NextResponse.json({ error: 'Malformed JSON body.' }, { status: 400 });
  }

  const existing = readVault(owner.ownerHash);
  const projectMap = new Map<string, Project>(existing.projects.map((p) => [p.id, p]));
  if (Array.isArray(body.projects)) {
    for (const rawProj of body.projects) {
      try {
        const sanitized = sanitizeImportedProject(
          typeof rawProj === 'string' ? rawProj : JSON.stringify(rawProj)
        );
        const prev = projectMap.get(sanitized.id);
        if (!prev || sanitized.updatedAt >= prev.updatedAt) {
          projectMap.set(sanitized.id, sanitized);
        }
      } catch {
        // Ignore invalid project entries
      }
    }
  }

  const charMap = new Map<string, CharacterProfile>(
    existing.characters.map((c) => [c.id, c])
  );
  if (Array.isArray(body.characters)) {
    for (const rawChar of body.characters) {
      const sanitizedChar = sanitizeCharacterProfile(rawChar);
      if (sanitizedChar) {
        const prev = charMap.get(sanitizedChar.id);
        if (!prev || sanitizedChar.updatedAt >= prev.updatedAt) {
          charMap.set(sanitizedChar.id, sanitizedChar);
        }
      }
    }
  }

  const nextVault: SyncVaultPayload = {
    projects: Array.from(projectMap.values()).sort((a, b) =>
      b.updatedAt.localeCompare(a.updatedAt)
    ),
    characters: Array.from(charMap.values()).sort((a, b) =>
      b.updatedAt.localeCompare(a.updatedAt)
    ),
    updatedAt: new Date().toISOString(),
  };
  writeVault(owner.ownerHash, nextVault);
  return NextResponse.json({
    ...nextVault,
    authMode: owner.authMode,
    user: owner.user,
  });
}

export async function DELETE(req: NextRequest) {
  const owner = extractVerifiedSyncOwner(req);
  if (!owner) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const projectId = req.nextUrl.searchParams.get('projectId');
  const characterId = req.nextUrl.searchParams.get('characterId');
  const existing = readVault(owner.ownerHash);
  const nextVault: SyncVaultPayload = {
    projects: projectId
      ? existing.projects.filter((p) => p.id !== projectId)
      : characterId
        ? existing.projects
        : [],
    characters: characterId
      ? existing.characters.filter((c) => c.id !== characterId)
      : projectId
        ? existing.characters
        : [],
    updatedAt: new Date().toISOString(),
  };
  writeVault(owner.ownerHash, nextVault);
  return NextResponse.json(nextVault);
}
