import { NextRequest, NextResponse } from 'next/server';

interface AiMagicWriteRequestBody {
  mode: 'whatsapp' | 'group' | 'instagram_dm' | 'captions' | 'comments' | 'stories' | 'text_messages';
  scenario: string;
  participantCount: number;
  length: 'short' | 'medium' | 'long';
  tone: 'funny' | 'romantic' | 'professional' | 'casual' | 'dramatic' | 'sarcastic' | 'friendly' | 'marketing';
  language: string;
  messageStyle?: string;
  context?: string;
}

const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 15;
const MAX_PROMPT_CHARS = 1000;
const rateBuckets = new Map<string, number[]>();

const DISALLOWED_PATTERNS = [
  /impersonat(e|ing)\s+(a\s+)?real\s+person/i,
  /bank\s*(fraud|scam|otp|verification\s*fake)/i,
  /forged?\s*(legal|court|police|medical)\s*(evidence|document|receipt)/i,
  /deceiv(e|ing)\s+(police|court|judge|employer)/i,
];

function evaluateRateLimit(clientKey: string): {
  allowed: boolean;
  remaining: number;
  resetUnixSec: number;
} {
  const now = Date.now();
  const existing = (rateBuckets.get(clientKey) ?? []).filter((t) => now - t < RATE_WINDOW_MS);
  const resetUnixSec = Math.ceil(((existing[0] ?? now) + RATE_WINDOW_MS) / 1000);
  if (existing.length >= RATE_MAX_REQUESTS) {
    rateBuckets.set(clientKey, existing);
    return { allowed: false, remaining: 0, resetUnixSec };
  }
  existing.push(now);
  rateBuckets.set(clientKey, existing);
  return {
    allowed: true,
    remaining: Math.max(0, RATE_MAX_REQUESTS - existing.length),
    resetUnixSec,
  };
}

function validateAiScenarioSafety(text: string): string | null {
  for (const rx of DISALLOWED_PATTERNS) {
    if (rx.test(text)) {
      return 'Scenario appears to request real-person impersonation or deceptive evidence fabrication, which is blocked.';
    }
  }
  return null;
}

function resolveActiveProvider(): 'openai' | 'gemini' | 'anthropic' | null {
  if (process.env.OPENAI_API_KEY?.trim()) return 'openai';
  if (process.env.GEMINI_API_KEY?.trim()) return 'gemini';
  if (process.env.ANTHROPIC_API_KEY?.trim()) return 'anthropic';
  return null;
}

interface GeneratedScriptPayload {
  title: string;
  caption?: string;
  participants: Array<{ name: string; isSelf: boolean }>;
  messages: Array<{ speaker: string; text: string; timestampLabel: string }>;
}

async function generateWithConfiguredProvider(
  body: AiMagicWriteRequestBody
): Promise<{ provider: 'openai' | 'gemini' | 'anthropic'; payload: GeneratedScriptPayload }> {
  const openAiKey = process.env.OPENAI_API_KEY?.trim();
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  const anthropicKey = process.env.ANTHROPIC_API_KEY?.trim();

  const targetCount = body.length === 'short' ? 4 : body.length === 'long' ? 12 : 6;
  const isSocialCopy = body.mode === 'captions' || body.mode === 'comments' || body.mode === 'stories';
  const systemPrompt = `You generate strictly FICTIONAL, creative, entertaining, or marketing UI mockup scripts for ${body.mode}.
Never impersonate real private individuals or generate deceptive legal/financial evidence.
Return strict JSON matching:
{"title": string, ${isSocialCopy ? '"caption": string, ' : ''}"participants": [{"name": string, "isSelf": boolean}], "messages": [{"speaker": string, "text": string, "timestampLabel": string}]}
Generate ${body.participantCount} fictional participants and ${targetCount} entries in language "${body.language}" with tone "${body.tone}".`;

  const userPrompt = `Scenario: ${body.scenario}\nMessage style: ${body.messageStyle || 'natural'}\nContext: ${body.context || 'none'}`;

  if (openAiKey) {
    const openAiBase = (process.env.OPENAI_BASE_URL?.trim() || 'https://api.openai.com/v1').replace(/\/$/, '');
    const openAiModel = process.env.OPENAI_MODEL?.trim() || 'gpt-4o-mini';
    const res = await fetch(`${openAiBase}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${openAiKey}`,
      },
      body: JSON.stringify({
        model: openAiModel,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      }),
    });
    if (!res.ok) {
      throw new Error(`OpenAI-compatible provider returned HTTP ${res.status}.`);
    }
    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const rawContent = data.choices?.[0]?.message?.content;
    if (!rawContent) throw new Error('Provider returned an empty completion.');
    return { provider: 'openai', payload: JSON.parse(rawContent) as GeneratedScriptPayload };
  }

  if (geminiKey) {
    const geminiModel = process.env.GEMINI_MODEL?.trim() || 'gemini-2.0-flash';
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(geminiModel)}:generateContent?key=${encodeURIComponent(geminiKey)}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: `${systemPrompt}\n\n${userPrompt}` }] }],
        generationConfig: { responseMimeType: 'application/json' },
      }),
    });
    if (!res.ok) {
      throw new Error(`Gemini provider returned HTTP ${res.status}.`);
    }
    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) throw new Error('Gemini returned an empty completion.');
    return { provider: 'gemini', payload: JSON.parse(rawText) as GeneratedScriptPayload };
  }

  if (anthropicKey) {
    const anthropicModel = process.env.ANTHROPIC_MODEL?.trim() || 'claude-3-5-haiku-latest';
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': anthropicKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: anthropicModel,
        max_tokens: 1200,
        system: systemPrompt,
        messages: [{ role: 'user', content: `${userPrompt}\n\nRespond with valid JSON only.` }],
      }),
    });
    if (!res.ok) {
      throw new Error(`Anthropic provider returned HTTP ${res.status}.`);
    }
    const data = (await res.json()) as {
      content?: Array<{ type: string; text?: string }>;
    };
    const rawText = data.content?.find((b) => b.type === 'text')?.text;
    if (!rawText) throw new Error('Anthropic returned an empty completion.');
    return { provider: 'anthropic', payload: JSON.parse(rawText) as GeneratedScriptPayload };
  }

  throw new Error('NO_PROVIDER_CONFIGURED');
}

export async function GET() {
  const activeProvider = resolveActiveProvider();
  return NextResponse.json({
    configured: Boolean(activeProvider),
    activeProvider,
    requiredEnvVars: ['OPENAI_API_KEY', 'GEMINI_API_KEY', 'ANTHROPIC_API_KEY'],
    limits: {
      maxRequestsPerMinute: RATE_MAX_REQUESTS,
      windowSeconds: RATE_WINDOW_MS / 1000,
      maxPromptChars: MAX_PROMPT_CHARS,
      maxMessagesPerRun: 12,
      maxParticipants: 8,
    },
  });
}

export async function POST(req: NextRequest) {
  const clientIp = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
  const rl = evaluateRateLimit(clientIp);
  const rlHeaders = {
    'X-RateLimit-Limit': String(RATE_MAX_REQUESTS),
    'X-RateLimit-Remaining': String(rl.remaining),
    'X-RateLimit-Reset': String(rl.resetUnixSec),
  };

  if (!rl.allowed) {
    return NextResponse.json(
      {
        error: `Fair-use rate limit exceeded (max ${RATE_MAX_REQUESTS} requests per minute). Please wait a few seconds.`,
      },
      { status: 429, headers: rlHeaders }
    );
  }

  let body: AiMagicWriteRequestBody;
  try {
    body = (await req.json()) as AiMagicWriteRequestBody;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400, headers: rlHeaders });
  }

  const scenario = typeof body.scenario === 'string' ? body.scenario.trim() : '';
  if (!scenario || scenario.length > MAX_PROMPT_CHARS) {
    return NextResponse.json(
      { error: `Scenario prompt is required (1 to ${MAX_PROMPT_CHARS} characters).` },
      { status: 400, headers: rlHeaders }
    );
  }

  const safetyViolation = validateAiScenarioSafety(`${scenario} ${body.context ?? ''}`);
  if (safetyViolation) {
    return NextResponse.json({ error: safetyViolation }, { status: 422, headers: rlHeaders });
  }

  const activeProvider = resolveActiveProvider();
  if (!activeProvider) {
    return NextResponse.json(
      {
        configured: false,
        error:
          'AI Magic Write requires a server-side API key (`OPENAI_API_KEY`, `GEMINI_API_KEY`, or `ANTHROPIC_API_KEY`). No key is configured on this server, and no fake AI output was simulated.',
        requiredEnvVars: ['OPENAI_API_KEY', 'GEMINI_API_KEY', 'ANTHROPIC_API_KEY'],
        limits: {
          maxRequestsPerMinute: RATE_MAX_REQUESTS,
          maxPromptChars: MAX_PROMPT_CHARS,
          maxMessagesPerRun: 12,
        },
      },
      { status: 503, headers: rlHeaders }
    );
  }

  try {
    const { provider, payload } = await generateWithConfiguredProvider({
      mode: body.mode || 'whatsapp',
      scenario,
      participantCount: Math.max(2, Math.min(8, Number(body.participantCount) || 2)),
      length: body.length || 'medium',
      tone: body.tone || 'casual',
      language: body.language || 'English',
      messageStyle: body.messageStyle,
      context: body.context,
    });
    return NextResponse.json(
      { configured: true, provider, result: payload },
      { headers: rlHeaders }
    );
  } catch (err) {
    return NextResponse.json(
      {
        configured: true,
        error: err instanceof Error ? err.message : 'AI provider request failed.',
      },
      { status: 502, headers: rlHeaders }
    );
  }
}
