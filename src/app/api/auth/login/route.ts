import { NextRequest, NextResponse } from 'next/server';
import {
  authenticateUserAccount,
  buildSessionCookieHeaderOptions,
  createSignedSessionToken,
} from '@/core/security/auth';

export async function POST(req: NextRequest) {
  let body: { email?: string; password?: string };
  try {
    body = (await req.json()) as { email?: string; password?: string };
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const result = authenticateUserAccount({
    email: body.email ?? '',
    password: body.password ?? '',
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  const { token, maxAgeSeconds } = createSignedSessionToken(result.user);
  const res = NextResponse.json({ user: result.user }, { status: 200 });
  res.cookies.set({
    ...buildSessionCookieHeaderOptions(maxAgeSeconds, req),
    value: token,
  });
  return res;
}
