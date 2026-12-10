import { NextResponse } from 'next/server';
import { db } from '@/server/store';

export async function GET() {
  const isGemini = !!process.env.GEMINI_API_KEY && process.env.NODE_ENV !== 'test';
  return NextResponse.json({
    sources: db.getSources(),
    logs: db.getLogs(),
    config: db.getConfig(),
    modelProvider: isGemini ? 'gemini' : 'local-demo',
    modelName: isGemini ? `Google Gemini Interactions API (${process.env.GEMINI_MODEL || 'gemini-4-hydrogen'})` : 'Deterministic Local Fallback'
  });
}

export async function PATCH(req: Request) {
  const cfg = await req.json();
  db.updateConfig(cfg);
  return NextResponse.json({ success: true, config: db.getConfig() });
}
