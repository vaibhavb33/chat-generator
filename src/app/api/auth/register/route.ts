import { NextRequest, NextResponse } from 'next/server';
import {
  buildSessionCookieHeaderOptions,
  createSignedSessionToken,
  registerUserAccount,
} from '@/core/security/auth';

export async function POST(req: NextRequest) {
  let body: { email?: string; password?: string; displayName?: string };
  try {
    body = (await req.json()) as { email?: string; password?: string; displayName?: string };
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const result = registerUserAccount({
    email: body.email ?? '',
    password: body.password ?? '',
    displayName: body.displayName,
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  const { token, maxAgeSeconds } = createSignedSessionToken(result.user);
  const res = NextResponse.json({ user: result.user }, { status: 201 });
  res.cookies.set({
    ...buildSessionCookieHeaderOptions(maxAgeSeconds, req),
    value: token,
  });
  return res;
}
