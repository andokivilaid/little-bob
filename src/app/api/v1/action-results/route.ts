import { NextResponse } from 'next/server';
import { db, sessionStore } from '@/server/store';
import crypto from 'crypto';

export async function POST(req: Request) {
  const body = await req.json();
  const result = body.result || body;
  const sessionId = body.sessionId || result?.sessionId;
  const actionId = result?.actionId || "unknown";
  const status = result?.status || "unknown";
  
  db.addLog({
    logId: crypto.randomUUID(),
    timestamp: new Date().toISOString(),
    action: actionId,
    summary: `Action ${status}`
  });

  if (sessionId && result?.screenshot?.data && result?.screenshot?.mimeType) {
    sessionStore.update(sessionId, {
      lastScreenshot: {
        mimeType: result.screenshot.mimeType,
        data: result.screenshot.data,
        capturedAt: new Date().toISOString(),
        url: result.snapshot?.url || '',
      },
    });
  }

  return NextResponse.json({ success: true, logged: true });
}
