import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { NextRequest } from 'next/server';

export const SESSION_COOKIE_NAME = 'chatforge_session';
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30; // 30 days
const VAULT_ROOT = path.join(os.tmpdir(), 'chatforge-cloud-sync');
const USERS_ROOT = path.join(VAULT_ROOT, 'users');

export interface PublicUserProfile {
  id: string;
  email: string;
  displayName: string;
}

interface StoredUserRecord extends PublicUserProfile {
  passwordHash: string;
  createdAt: string;
  updatedAt: string;
}

export interface SessionPayload {
  userId: string;
  email: string;
  displayName: string;
  exp: number;
}

function getSessionSecret(): string {
  const fromEnv = process.env.CHATFORGE_SESSION_SECRET;
  if (fromEnv && fromEnv.length >= 24) return fromEnv;

  fs.mkdirSync(VAULT_ROOT, { recursive: true, mode: 0o700 });
  const secretPath = path.join(VAULT_ROOT, '.session-secret');
  if (fs.existsSync(secretPath)) {
    const existing = fs.readFileSync(secretPath, 'utf8').trim();
    if (existing.length >= 32) return existing;
  }
  const generated = crypto.randomBytes(32).toString('hex');
  fs.writeFileSync(secretPath, generated, { encoding: 'utf8', mode: 0o600 });
  return generated;
}

function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isValidEmail(raw: string): boolean {
  const email = normalizeEmail(raw);
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

function getEmailHash(email: string): string {
  return crypto.createHash('sha256').update(normalizeEmail(email)).digest('hex');
}

function getUserFilePath(emailHash: string): string {
  if (!/^[a-f0-9]{64}$/.test(emailHash)) {
    throw new Error('Invalid email identifier.');
  }
  fs.mkdirSync(USERS_ROOT, { recursive: true, mode: 0o700 });
  return path.join(USERS_ROOT, `${emailHash}.json`);
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  try {
    const expected = Buffer.from(expectedHex, 'hex');
    const actual = crypto.scryptSync(password, salt, 64);
    if (expected.length !== actual.length) return false;
    return crypto.timingSafeEqual(expected, actual);
  } catch {
    return false;
  }
}

export function registerUserAccount(input: {
  email: string;
  password: string;
  displayName?: string;
}): { ok: true; user: PublicUserProfile } | { ok: false; status: number; error: string } {
  if (!isValidEmail(input.email)) {
    return { ok: false, status: 400, error: 'Please enter a valid email address.' };
  }
  if (typeof input.password !== 'string' || input.password.length < 8 || input.password.length > 128) {
    return {
      ok: false,
      status: 400,
      error: 'Password must be between 8 and 128 characters.',
    };
  }

  const normalized = normalizeEmail(input.email);
  const emailHash = getEmailHash(normalized);
  const userPath = getUserFilePath(emailHash);
  if (fs.existsSync(userPath)) {
    return {
      ok: false,
      status: 409,
      error: 'An account with this email already exists. Please sign in instead.',
    };
  }

  const now = new Date().toISOString();
  const safeName =
    (input.displayName ?? '').trim().slice(0, 60) || normalized.split('@')[0] || 'Creator';
  const userId = `usr_${crypto.randomBytes(12).toString('hex')}`;
  const record: StoredUserRecord = {
    id: userId,
    email: normalized,
    displayName: safeName,
    passwordHash: hashPassword(input.password),
    createdAt: now,
    updatedAt: now,
  };
  fs.writeFileSync(userPath, JSON.stringify(record), { encoding: 'utf8', mode: 0o600 });
  return {
    ok: true,
    user: { id: record.id, email: record.email, displayName: record.displayName },
  };
}

export function authenticateUserAccount(input: {
  email: string;
  password: string;
}): { ok: true; user: PublicUserProfile } | { ok: false; status: number; error: string } {
  if (!isValidEmail(input.email) || typeof input.password !== 'string' || input.password.length === 0) {
    return { ok: false, status: 401, error: 'Invalid email or password.' };
  }
  const normalized = normalizeEmail(input.email);
  const userPath = getUserFilePath(getEmailHash(normalized));
  if (!fs.existsSync(userPath)) {
    return { ok: false, status: 401, error: 'Invalid email or password.' };
  }
  try {
    const raw = fs.readFileSync(userPath, 'utf8');
    const record = JSON.parse(raw) as StoredUserRecord;
    if (!verifyPassword(input.password, record.passwordHash)) {
      return { ok: false, status: 401, error: 'Invalid email or password.' };
    }
    return {
      ok: true,
      user: {
        id: record.id,
        email: record.email,
        displayName: record.displayName,
      },
    };
  } catch {
    return { ok: false, status: 401, error: 'Invalid email or password.' };
  }
}

export function createSignedSessionToken(user: PublicUserProfile): {
  token: string;
  maxAgeSeconds: number;
} {
  const payload: SessionPayload = {
    userId: user.id,
    email: user.email,
    displayName: user.displayName,
    exp: Math.floor(Date.now() / 1000) + SESSION_MAX_AGE_SECONDS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  return { token: `${encoded}.${sig}`, maxAgeSeconds: SESSION_MAX_AGE_SECONDS };
}

export function verifySignedSessionToken(rawToken: string | undefined | null): SessionPayload | null {
  if (!rawToken || typeof rawToken !== 'string') return null;
  const parts = rawToken.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  try {
    const expectedSig = crypto
      .createHmac('sha256', getSessionSecret())
      .update(encoded)
      .digest('base64url');
    const a = Buffer.from(sig, 'utf8');
    const b = Buffer.from(expectedSig, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return null;
    }
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;
    if (
      !parsed ||
      typeof parsed.userId !== 'string' ||
      typeof parsed.email !== 'string' ||
      typeof parsed.exp !== 'number' ||
      parsed.exp < Math.floor(Date.now() / 1000)
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function getSessionFromRequest(req: NextRequest): SessionPayload | null {
  const cookieVal = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  return verifySignedSessionToken(cookieVal);
}

export function buildSessionCookieHeaderOptions(maxAge: number, req?: NextRequest) {
  const isHttps =
    req?.headers.get('x-forwarded-proto') === 'https' ||
    req?.nextUrl?.protocol === 'https:';
  return {
    name: SESSION_COOKIE_NAME,
    httpOnly: true,
    sameSite: 'lax' as const,
    path: '/',
    secure: process.env.NODE_ENV === 'production' && isHttps,
    maxAge,
  };
}

export function extractVerifiedSyncOwner(req: NextRequest): {
  ownerHash: string;
  authMode: 'session' | 'bearer';
  user: PublicUserProfile | null;
} | null {
  const session = getSessionFromRequest(req);
  if (session) {
    return {
      ownerHash: crypto.createHash('sha256').update(`account:${session.userId}`).digest('hex'),
      authMode: 'session',
      user: {
        id: session.userId,
        email: session.email,
        displayName: session.displayName,
      },
    };
  }

  const auth = req.headers.get('authorization');
  if (auth && auth.startsWith('Bearer ')) {
    const token = auth.slice(7).trim();
    if (token.length >= 24 && !/[^a-zA-Z0-9._~+/-]/.test(token)) {
      return {
        ownerHash: crypto.createHash('sha256').update(token).digest('hex'),
        authMode: 'bearer',
        user: null,
      };
    }
  }

  return null;
}
