import { NextRequest, NextResponse } from 'next/server';
import { buildSessionCookieHeaderOptions } from '@/core/security/auth';

export async function POST(req: NextRequest) {
  const res = NextResponse.json({ ok: true });
  res.cookies.set({
    ...buildSessionCookieHeaderOptions(0, req),
    value: '',
  });
  return res;
}
