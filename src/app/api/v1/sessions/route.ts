import { NextResponse } from 'next/server';
import { db, sessionStore } from '@/server/store';

export async function POST(req: Request) {
  const { sessionId } = await req.json().catch(() => ({}));
  const id = sessionId || `sess_${crypto.randomUUID()}`;
  const session = sessionStore.get(id);
  return NextResponse.json({
    sessionId: id,
    config: db.getPublicConfig(),
    isAdmin: !!session.isAdmin,
    sourcesCount: db.getSources().length,
  });
}
