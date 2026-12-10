import { NextResponse } from 'next/server';
import { db } from '@/server/store';

export async function POST(req: Request) {
  const body = await req.json();
  const result = body.result || body;
  const actionId = result?.actionId || "unknown";
  const status = result?.status || "unknown";
  
  db.addLog({
    logId: crypto.randomUUID(),
    timestamp: new Date().toISOString(),
    action: actionId,
    summary: `Action ${status}`
  });

  return NextResponse.json({ success: true, logged: true });
}
