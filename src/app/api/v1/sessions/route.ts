import { NextResponse } from 'next/server';
import { z } from 'zod';
import { db, sessionStore } from '@/server/store';
import { PageContextSchema, PageTrailEntrySchema } from '@/shared/contracts';

const PageTrailArraySchema = z.array(PageTrailEntrySchema);

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const sessionId = typeof body?.sessionId === 'string' && body.sessionId ? body.sessionId : undefined;
  const id = sessionId || `sess_${crypto.randomUUID()}`;
  const session = sessionStore.get(id);
  const now = new Date().toISOString();

  if (body?.pageTrail !== undefined) {
    const parsedTrail = PageTrailArraySchema.safeParse(body.pageTrail);
    if (parsedTrail.success) {
      sessionStore.update(id, {
        pageTrail: parsedTrail.data.slice(-10),
      });
    }
  }

  if (body?.pageContext !== undefined) {
    const parsedContext = PageContextSchema.safeParse(body.pageContext);
    if (parsedContext.success) {
      const currentPage = {
        ...parsedContext.data,
        updatedAt: now,
      };
      const updates: Parameters<typeof sessionStore.update>[1] = { currentPage };

      if (body?.pageTrail === undefined) {
        const existingTrail = Array.isArray(session.pageTrail) ? session.pageTrail : [];
        const lastEntry = existingTrail[existingTrail.length - 1];
        if (!lastEntry || lastEntry.url !== currentPage.url) {
          updates.pageTrail = [
            ...existingTrail,
            {
              url: currentPage.url,
              path: currentPage.path,
              hash: currentPage.hash,
              title: currentPage.title,
              visitedAt: now,
            },
          ].slice(-10);
        }
      }

      sessionStore.update(id, updates);
    }
  }

  const updatedSession = sessionStore.get(id);
  return NextResponse.json({
    sessionId: id,
    config: db.getPublicConfig(),
    isAdmin: !!updatedSession.isAdmin,
    sourcesCount: db.getSources().length,
    currentPage: updatedSession.currentPage || null,
  });
}
