import { describe, it, expect, beforeEach, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { computeCrc32, createZipBytes } from '@/core/export/zipBuilder';
import { LOCALES, getLocaleConfig } from '@/core/i18n/locales';
import { GET as aiMagicWriteGet, POST as aiMagicWritePost } from '@/app/api/ai/magic-write/route';
import { POST as registerPost } from '@/app/api/auth/register/route';
import { POST as loginPost } from '@/app/api/auth/login/route';
import { GET as sessionGet } from '@/app/api/auth/session/route';
import { GET as syncGet, POST as syncPost, DELETE as syncDelete } from '@/app/api/sync/route';
import { useStudioStore, getActiveConversation } from '@/core/store/useStudioStore';
import { createSeedProject } from '@/core/engine/seedData';
import {
  getVideoDimensions,
  detectVideoCapabilities,
  exportAnimatedChatVideo,
} from '@/core/export/videoExporter';

describe('ZIP Builder (Carousel & Batch Exports)', () => {
  it('builds a valid PKZip archive with accurate CRC-32 and EOCD records', () => {
    const data1 = new TextEncoder().encode('slide-1-png-payload');
    const data2 = new TextEncoder().encode('slide-2-png-payload');
    const zip = createZipBytes([
      { name: 'slide-01.png', data: data1 },
      { name: 'slide-02.png', data: data2 },
    ]);

    // Local File Header signature: PK\x03\x04
    expect(zip[0]).toBe(0x50);
    expect(zip[1]).toBe(0x4b);
    expect(zip[2]).toBe(0x03);
    expect(zip[3]).toBe(0x04);

    // EOCD signature at tail (-22 bytes): PK\x05\x06
    const eocdOffset = zip.length - 22;
    expect(zip[eocdOffset]).toBe(0x50);
    expect(zip[eocdOffset + 1]).toBe(0x4b);
    expect(zip[eocdOffset + 2]).toBe(0x05);
    expect(zip[eocdOffset + 3]).toBe(0x06);
    expect(computeCrc32(data1)).not.toBe(0);
  });
});

describe('11-Language Multilingual & RTL Support', () => {
  it('supports all 11 required languages with Arabic RTL direction', () => {
    const required = ['en', 'es', 'fr', 'ar', 'pt', 'de', 'ja', 'id', 'tr', 'zh-CN', 'hi'];
    for (const code of required) {
      const cfg = getLocaleConfig(code);
      expect(cfg.code).toBe(code);
      expect(cfg.uiStrings.online.length).toBeGreaterThan(0);
      expect(cfg.uiStrings.delivered.length).toBeGreaterThan(0);
      expect(cfg.uiStrings.read.length).toBeGreaterThan(0);
    }
    expect(Object.keys(LOCALES).length).toBeGreaterThanOrEqual(11);
    expect(getLocaleConfig('ar').direction).toBe('rtl');
    expect(getLocaleConfig('ja').uiStrings.read).toBe('既読');
    expect(getLocaleConfig('tr').uiStrings.online).toBe('çevrimiçi');
    expect(getLocaleConfig('zh-CN').uiStrings.typing).toBe('正在输入...');
  });
});

describe('AI Magic Write API (/api/ai/magic-write)', () => {
  it('blocks real-person impersonation / evidence fabrication scenarios', async () => {
    const req = new NextRequest('http://localhost/api/ai/magic-write', {
      method: 'POST',
      body: JSON.stringify({
        mode: 'whatsapp',
        scenario: 'Create forged legal court evidence to deceive judge',
        participantCount: 2,
        length: 'short',
        tone: 'casual',
        language: 'English',
      }),
    });
    const res = await aiMagicWritePost(req);
    expect(res.status).toBe(422);
  });

  it('reports honest 503 configuration notice when no AI API key is set', async () => {
    const prevOpenAi = process.env.OPENAI_API_KEY;
    const prevGemini = process.env.GEMINI_API_KEY;
    const prevAnthropic = process.env.ANTHROPIC_API_KEY;
    delete process.env.OPENAI_API_KEY;
    delete process.env.GEMINI_API_KEY;
    delete process.env.ANTHROPIC_API_KEY;

    const statusRes = await aiMagicWriteGet();
    expect(statusRes.status).toBe(200);
    const statusJson = (await statusRes.json()) as {
      configured: boolean;
      limits: { maxRequestsPerMinute: number; maxPromptChars: number };
    };
    expect(statusJson.configured).toBe(false);
    expect(statusJson.limits.maxRequestsPerMinute).toBe(15);

    const req = new NextRequest('http://localhost/api/ai/magic-write', {
      method: 'POST',
      body: JSON.stringify({
        mode: 'whatsapp',
        scenario: 'Two roommates debating pineapple on pizza',
        participantCount: 2,
        length: 'short',
        tone: 'funny',
        language: 'English',
      }),
    });
    const res = await aiMagicWritePost(req);
    expect(res.status).toBe(503);
    expect(res.headers.get('X-RateLimit-Limit')).toBe('15');
    const json = (await res.json()) as { configured: boolean; requiredEnvVars: string[] };
    expect(json.configured).toBe(false);
    expect(json.requiredEnvVars).toContain('OPENAI_API_KEY');
    expect(json.requiredEnvVars).toContain('ANTHROPIC_API_KEY');

    process.env.OPENAI_API_KEY = prevOpenAi;
    process.env.GEMINI_API_KEY = prevGemini;
    process.env.ANTHROPIC_API_KEY = prevAnthropic;
  });

  it('calls configured server AI provider cleanly without exposing secrets', async () => {
    const prevOpenAi = process.env.OPENAI_API_KEY;
    process.env.OPENAI_API_KEY = 'sk-test-server-only-key';
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  title: 'Pizza Debate',
                  participants: [
                    { name: 'Sam', isSelf: false },
                    { name: 'You', isSelf: true },
                  ],
                  messages: [
                    { speaker: 'Sam', text: 'Pineapple belongs on pizza!', timestampLabel: '8:10 PM' },
                  ],
                }),
              },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    const req = new NextRequest('http://localhost/api/ai/magic-write', {
      method: 'POST',
      body: JSON.stringify({
        mode: 'whatsapp',
        scenario: 'Two roommates debating pineapple on pizza',
        participantCount: 2,
        length: 'short',
        tone: 'funny',
        language: 'English',
      }),
    });
    const res = await aiMagicWritePost(req);
    expect(res.status).toBe(200);
    const json = (await res.json()) as { configured: boolean; result: { title: string } };
    expect(json.configured).toBe(true);
    expect(json.result.title).toBe('Pizza Debate');

    fetchSpy.mockRestore();
    if (prevOpenAi === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = prevOpenAi;
  });
});

describe('Authenticated Isolated Cloud Sync API (/api/sync)', () => {
  it('enforces Bearer token auth and isolates vaults by token owner', async () => {
    const unauthReq = new NextRequest('http://localhost/api/sync', { method: 'GET' });
    expect((await syncGet(unauthReq)).status).toBe(401);

    const tokenA = 'owner-alpha-sync-token-1234567890';
    const tokenB = 'owner-bravo-sync-token-0987654321';
    const projA = createSeedProject('whatsapp-chat');
    projA.title = 'Alpha Secret Chat';

    const saveRes = await syncPost(
      new NextRequest('http://localhost/api/sync', {
        method: 'POST',
        headers: { Authorization: `Bearer ${tokenA}` },
        body: JSON.stringify({ projects: [projA], characters: [] }),
      })
    );
    expect(saveRes.status).toBe(200);

    // Owner B must NOT see Owner A's project
    const readB = await syncGet(
      new NextRequest('http://localhost/api/sync', {
        method: 'GET',
        headers: { Authorization: `Bearer ${tokenB}` },
      })
    );
    const dataB = (await readB.json()) as { projects: unknown[] };
    expect(dataB.projects).toHaveLength(0);

    // Owner A sees Owner A's project, then cleans up
    const readA = await syncGet(
      new NextRequest('http://localhost/api/sync', {
        method: 'GET',
        headers: { Authorization: `Bearer ${tokenA}` },
      })
    );
    const dataA = (await readA.json()) as { projects: Array<{ title: string }> };
    expect(dataA.projects.some((p) => p.title === 'Alpha Secret Chat')).toBe(true);

    await syncDelete(
      new NextRequest('http://localhost/api/sync', {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${tokenA}` },
      })
    );
  });
});

describe('Reusable Characters & Carousel Slide Store Actions', () => {
  beforeEach(() => {
    const seed = createSeedProject('whatsapp-chat');
    useStudioStore.setState({
      project: seed,
      renderedProject: seed,
      characters: [],
    });
  });

  it('creates, duplicates, applies, and deletes reusable characters + manages carousel slides', async () => {
    const store = useStudioStore.getState();
    await store.saveCharacter({
      id: 'char_test_1',
      characterName: 'Jordan',
      displayName: 'Jordan Lee',
      username: '@jordan',
      description: 'Product Lead',
      preferredRole: 'contact',
      colorHex: '#2563EB',
    });

    expect(useStudioStore.getState().characters).toHaveLength(1);
    await store.duplicateCharacter('char_test_1');
    expect(useStudioStore.getState().characters).toHaveLength(2);

    store.applyCharacterToConversation('char_test_1', false);
    const conv = getActiveConversation(useStudioStore.getState().project);
    const contact = useStudioStore
      .getState()
      .project.cast.find((p) => p.id !== conv.selfParticipantId);
    expect(contact?.displayName).toBe('Jordan Lee');

    await store.deleteCharacter('char_test_1');
    expect(useStudioStore.getState().characters).toHaveLength(1);

    // Carousel slide CRUD: unlimited slides, duplicate, reorder, individual edit
    store.ensureCarouselSlides();
    expect(useStudioStore.getState().project.carouselSlides?.length).toBe(2);
    for (let s = 3; s <= 12; s++) {
      store.addCarouselSlide(`Slide ${s}`);
    }
    const slides12 = useStudioStore.getState().project.carouselSlides ?? [];
    expect(slides12.length).toBe(12);
    store.duplicateCarouselSlide(slides12[0].id);
    const slides13 = useStudioStore.getState().project.carouselSlides ?? [];
    expect(slides13.length).toBe(13);
    expect(slides13[1].title).toContain('(Copy)');
    store.moveCarouselSlide(slides13[1].id, 'up');
    expect(useStudioStore.getState().project.carouselSlides?.[0].id).toBe(slides13[1].id);
    store.updateCarouselSlide(slides13[1].id, {
      messageStartIndex: 1,
      messageEndIndex: 3,
      backgroundCss: 'linear-gradient(135deg, #0f172a 0%, #312e81 55%, #1e1b4b 100%)',
    });
    const updatedSlide = useStudioStore.getState().project.carouselSlides?.[0];
    expect(updatedSlide?.messageStartIndex).toBe(1);
    expect(updatedSlide?.messageEndIndex).toBe(3);
    expect(updatedSlide?.backgroundCss).toContain('#0f172a');
  });
});

describe('Free Video & Animation Creator', () => {
  beforeEach(() => {
    const seed = createSeedProject('whatsapp-chat');
    useStudioStore.setState({
      project: seed,
      renderedProject: seed,
      ui: {
        ...useStudioStore.getState().ui,
        isTimelineOpen: false,
        timelineVisibleCount: 999,
      },
    });
  });

  it('computes exact dimensions across 9:16, 16:9, 4:5, and 1:1 from 720p to 4k without watermarks', () => {
    const seed = createSeedProject('whatsapp-chat');
    expect(seed.theme.safetyBadge.enabled).toBe(false);

    expect(getVideoDimensions('9:16', '720p')).toEqual({ width: 540, height: 960 });
    expect(getVideoDimensions('16:9', '720p')).toEqual({ width: 1280, height: 720 });
    expect(getVideoDimensions('4:5', '1080p')).toEqual({ width: 1080, height: 1350 });
    expect(getVideoDimensions('1:1', '1440p')).toEqual({ width: 1440, height: 1440 });
    expect(getVideoDimensions('16:9', '4k')).toEqual({ width: 3840, height: 2160 });
    expect(getVideoDimensions('1:1', '4k')).toEqual({ width: 2160, height: 2160 });
  });

  it('supports interactive step jumping, per-message delays, transitions, and voice toggle in store', () => {
    const store = useStudioStore.getState();
    const conv = getActiveConversation(store.project);
    const firstMsgId = conv.messages[0].id;

    store.setTimelineVisibleCount(2);
    expect(useStudioStore.getState().ui.timelineVisibleCount).toBe(2);

    store.updateVideoOptions({
      aspectRatio: '16:9',
      resolution: '1440p',
      fps: 24,
      transitionEffect: 'slide',
      simulateVoicePlayback: false,
      perMessageDelays: { [firstMsgId]: 1200 },
    });
    // Sequential partial updates must preserve prior fields (regression guard)
    store.updateVideoOptions({
      backgroundCss: 'linear-gradient(135deg, #4f46e5 0%, #ec4899 100%)',
    });

    const opts = useStudioStore.getState().project.timeline.videoOptions;
    expect(opts?.aspectRatio).toBe('16:9');
    expect(opts?.resolution).toBe('1440p');
    expect(opts?.fps).toBe(24);
    expect(opts?.transitionEffect).toBe('slide');
    expect(opts?.simulateVoicePlayback).toBe(false);
    expect(opts?.perMessageDelays?.[firstMsgId]).toBe(1200);
    expect(opts?.backgroundCss).toContain('#ec4899');
  });

  it('cancels cleanly when AbortSignal is already aborted and honors honest capability detection', async () => {
    const caps = detectVideoCapabilities();
    expect(['mp4', 'webm']).toContain(caps.extension);

    const seed = createSeedProject('whatsapp-chat');
    const controller = new AbortController();
    controller.abort();
    await expect(
      exportAnimatedChatVideo(seed, undefined, { signal: controller.signal })
    ).rejects.toThrow(/cancelled/i);
  });
});

describe('Free User Account Authentication & Private Character/Project Cloud Sync', () => {
  it('registers, authenticates, isolates private vaults across accounts, and sanitizes synced character avatars', async () => {
    const uniq = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const emailA = `creator.a.${uniq}@example.com`;
    const emailB = `creator.b.${uniq}@example.com`;

    // Reject weak short password
    const badReg = await registerPost(
      new NextRequest('http://localhost/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({ email: emailA, password: '123', displayName: 'Creator A' }),
      })
    );
    expect(badReg.status).toBe(400);

    // Register User A & inspect signed HTTP-only session cookie
    const regA = await registerPost(
      new NextRequest('http://localhost/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          email: emailA,
          password: 'SecurePassword123!',
          displayName: 'Creator A',
        }),
      })
    );
    expect(regA.status).toBe(201);
    const cookieA = regA.cookies.get('chatforge_session')?.value;
    expect(cookieA).toBeTruthy();

    // Duplicate registration must fail with 409
    const dupA = await registerPost(
      new NextRequest('http://localhost/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          email: emailA,
          password: 'SecurePassword123!',
          displayName: 'Duplicate A',
        }),
      })
    );
    expect(dupA.status).toBe(409);

    // Wrong password rejected cleanly with 401
    const badLogin = await loginPost(
      new NextRequest('http://localhost/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: emailA, password: 'WrongPassword!' }),
      })
    );
    expect(badLogin.status).toBe(401);

    // Register User B
    const regB = await registerPost(
      new NextRequest('http://localhost/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          email: emailB,
          password: 'OtherPassword123!',
          displayName: 'Creator B',
        }),
      })
    );
    expect(regB.status).toBe(201);
    const cookieB = regB.cookies.get('chatforge_session')?.value;
    expect(cookieB).toBeTruthy();

    // Verify User A session endpoint
    const sessRes = await sessionGet(
      new NextRequest('http://localhost/api/auth/session', {
        headers: { Cookie: `chatforge_session=${cookieA}` },
      })
    );
    const sessJson = (await sessRes.json()) as {
      authenticated: boolean;
      user?: { email: string };
    };
    expect(sessJson.authenticated).toBe(true);
    expect(sessJson.user?.email).toBe(emailA);

    // User A pushes private project + character (including unsafe avatar test + safe PNG avatar)
    const projA = createSeedProject('whatsapp-chat');
    projA.title = 'Private Account Vault Chat';
    const validPng =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

    const pushRes = await syncPost(
      new NextRequest('http://localhost/api/sync', {
        method: 'POST',
        headers: { Cookie: `chatforge_session=${cookieA}` },
        body: JSON.stringify({
          projects: [projA],
          characters: [
            {
              id: 'char_safe',
              characterName: 'Safe Persona',
              displayName: 'Safe Persona',
              username: '@safe',
              avatarDataUrl: validPng,
              preferredRole: 'contact',
              colorHex: '#4F46E5',
            },
            {
              id: 'char_xss',
              characterName: 'Bad Avatar Persona',
              displayName: 'Bad Avatar Persona',
              avatarDataUrl: 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=',
              preferredRole: 'contact',
              colorHex: '#000000',
            },
          ],
        }),
      })
    );
    expect(pushRes.status).toBe(200);
    const pushData = (await pushRes.json()) as {
      projects: Array<{ title: string }>;
      characters: Array<{ id: string; avatarDataUrl?: string }>;
    };
    expect(pushData.projects).toHaveLength(1);
    expect(pushData.characters.find((c) => c.id === 'char_safe')?.avatarDataUrl).toBe(validPng);
    expect(pushData.characters.find((c) => c.id === 'char_xss')?.avatarDataUrl).toBeUndefined();

    // User B MUST NOT see User A's projects or characters
    const readB = await syncGet(
      new NextRequest('http://localhost/api/sync', {
        headers: { Cookie: `chatforge_session=${cookieB}` },
      })
    );
    const dataB = (await readB.json()) as { projects: unknown[]; characters: unknown[] };
    expect(dataB.projects).toHaveLength(0);
    expect(dataB.characters).toHaveLength(0);

    // Delete individual synced character + clean up User A vault
    const delChar = await syncDelete(
      new NextRequest('http://localhost/api/sync?characterId=char_xss', {
        method: 'DELETE',
        headers: { Cookie: `chatforge_session=${cookieA}` },
      })
    );
    const afterDel = (await delChar.json()) as { characters: Array<{ id: string }> };
    expect(afterDel.characters.map((c) => c.id)).toEqual(['char_safe']);

    await syncDelete(
      new NextRequest('http://localhost/api/sync', {
        method: 'DELETE',
        headers: { Cookie: `chatforge_session=${cookieA}` },
      })
    );
  });

  it('supports editing characters with avatars and appending reusable members to group cast', async () => {
    const seed = createSeedProject('whatsapp-group-chat');
    useStudioStore.setState({
      project: seed,
      renderedProject: seed,
      characters: [],
    });
    const store = useStudioStore.getState();
    const validPng =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

    await store.saveCharacter({
      id: 'char_avatar_1',
      characterName: 'Maya',
      displayName: 'Maya Patel',
      username: '@maya',
      avatarDataUrl: validPng,
      description: 'Designer',
      preferredRole: 'group_member',
      colorHex: '#059669',
    });

    // Update existing character in place
    await store.saveCharacter({
      id: 'char_avatar_1',
      characterName: 'Maya P.',
      displayName: 'Maya Patel (Updated)',
      username: '@mayap',
      avatarDataUrl: validPng,
      description: 'Staff Designer',
      preferredRole: 'group_member',
      colorHex: '#059669',
    });

    const allChars = useStudioStore.getState().characters;
    const matching = allChars.filter((c) => c.id === 'char_avatar_1');
    expect(matching).toHaveLength(1);
    expect(matching[0].displayName).toBe('Maya Patel (Updated)');
    expect(matching[0].avatarDataUrl).toBe(validPng);

    const beforeCastCount = useStudioStore.getState().project.cast.length;
    store.applyCharacterToConversation('char_avatar_1', 'add_member');
    const afterCast = useStudioStore.getState().project.cast;
    expect(afterCast.length).toBe(beforeCastCount + 1);
    expect(afterCast.some((p) => p.displayName === 'Maya Patel (Updated)' && p.avatarDataUrl === validPng)).toBe(true);
    await store.deleteCharacter('char_avatar_1');
  });
});
