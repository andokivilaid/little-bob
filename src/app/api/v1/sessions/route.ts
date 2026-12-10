import { NextResponse } from 'next/server';
import { db } from '@/server/store';

export async function POST(req: Request) {
  const { projectId, sessionId } = await req.json().catch(() => ({}));
  let id = sessionId || `sess_${crypto.randomUUID()}`;
  return NextResponse.json({
    sessionId: id,
    config: db.getConfig()
  });
}
