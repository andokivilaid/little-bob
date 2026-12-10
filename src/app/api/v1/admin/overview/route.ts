import { NextResponse } from 'next/server';
import { db } from '@/server/store';

export async function GET() {
  return NextResponse.json({
    sources: db.getSources(),
    logs: db.getLogs(),
    config: db.getConfig()
  });
}

export async function PATCH(req: Request) {
  const cfg = await req.json();
  db.updateConfig(cfg);
  return NextResponse.json({ success: true, config: db.getConfig() });
}
