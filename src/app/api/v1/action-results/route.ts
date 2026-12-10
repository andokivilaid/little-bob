import { NextResponse } from 'next/server';
import { db } from '@/server/store';

export async function POST(req: Request) {
  const { sessionId, result } = await req.json();
  
  db.addLog({
    logId: crypto.randomUUID(),
    timestamp: new Date().toISOString(),
    action: result.actionId,
    summary: `Action ${result.status}`
  });

  return NextResponse.json({ success: true, logged: true });
}
