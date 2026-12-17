import { NextResponse } from 'next/server';
import { db } from '@/server/store';
import { setAdminPassword } from '@/server/adminAuth';
import { WidgetConfigSchema } from '@/shared/contracts';

export async function GET() {
  const isGemini = !!process.env.GEMINI_API_KEY && process.env.NODE_ENV !== 'test';
  return NextResponse.json({
    sources: db.getSources(),
    logs: db.getLogs(),
    config: db.getPublicConfig(),
    siteMap: db.getSiteMap(),
    fileSearchStoreName: db.getFileSearchStoreName() || null,
    fileSearchEnabled: isGemini,
    modelProvider: isGemini ? 'gemini' : 'local-demo',
    modelName: isGemini ? `Google Gemini Interactions API (${process.env.GEMINI_MODEL || 'gemini-4-hydrogen'})` : 'Deterministic Local Fallback'
  });
}

export async function PATCH(req: Request) {
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== 'object') {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
  }

  const { newAdminPassword, ...rawConfig } = body as Record<string, unknown>;

  if (newAdminPassword !== undefined) {
    if (typeof newAdminPassword !== 'string' || newAdminPassword.trim().length === 0) {
      return NextResponse.json({ error: 'newAdminPassword must be a non-empty string' }, { status: 400 });
    }
    setAdminPassword(newAdminPassword);
  }

  const parsed = WidgetConfigSchema.partial().safeParse(rawConfig);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid config fields', details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  if (Object.keys(parsed.data).length > 0) {
    db.updateConfig(parsed.data);
  }

  return NextResponse.json({ success: true, config: db.getPublicConfig() });
}
