import { NextResponse } from 'next/server';
import { KnowledgeAdapter } from '@/server/adapters/knowledge';
import { ModelAdapter } from '@/server/adapters/model';
import { sessionStore } from '@/server/store';
import { AttachmentPayload, AttachmentPayloadSchema } from '@/shared/contracts';

export const maxDuration = 300;

const MAX_ATTACHMENTS = 5;
const MAX_ATTACHMENT_BASE64_BYTES = 7 * 1024 * 1024; // 7MB base64 string

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const {
      sessionId,
      message,
      mode,
      snapshot: rawSnapshot,
      attachments: rawAttachments,
      screenshot,
      actionFeedback,
    } = body;

    let attachments: AttachmentPayload[] | undefined;
    if (rawAttachments !== undefined) {
      if (!Array.isArray(rawAttachments)) {
        return NextResponse.json({ error: 'attachments must be an array' }, { status: 400 });
      }
      if (rawAttachments.length > MAX_ATTACHMENTS) {
        return NextResponse.json(
          { error: `Too many attachments (max ${MAX_ATTACHMENTS})` },
          { status: 400 }
        );
      }
      attachments = [];
      for (const item of rawAttachments) {
        const parsed = AttachmentPayloadSchema.safeParse(item);
        if (!parsed.success) {
          return NextResponse.json(
            { error: 'Invalid attachment payload', details: parsed.error.flatten() },
            { status: 400 }
          );
        }
        if (Buffer.byteLength(parsed.data.data, 'utf8') > MAX_ATTACHMENT_BASE64_BYTES) {
          return NextResponse.json(
            { error: `Attachment "${parsed.data.name}" exceeds 7MB base64 limit` },
            { status: 400 }
          );
        }
        attachments.push(parsed.data);
      }
    }

    const snapshot = Object.assign(
      {
        documentId: 'doc_1',
        navigationId: 'nav_1',
        revision: 1,
        url: '',
        origin: '',
        path: '/',
        title: '',
        language: 'en',
        headings: [],
        mainText: '',
        elements: [],
        forms: [],
      },
      rawSnapshot || {}
    );

    const effectiveMode = mode || 'auto';

    if (sessionId && (snapshot.url || snapshot.path)) {
      const now = new Date().toISOString();
      const pageUrl = snapshot.url || snapshot.path;
      const currentPage = {
        url: pageUrl,
        path: snapshot.path || '/',
        hash: snapshot.hash || '',
        title: snapshot.title || '',
        headings: Array.isArray(snapshot.headings) ? snapshot.headings.slice(0, 10) : [],
        updatedAt: now,
      };
      const existing = sessionStore.get(sessionId);
      const trail = Array.isArray(existing.pageTrail) ? [...existing.pageTrail] : [];
      const last = trail[trail.length - 1];
      if (!last || last.url !== pageUrl) {
        trail.push({
          url: pageUrl,
          path: currentPage.path,
          hash: currentPage.hash,
          title: currentPage.title,
          visitedAt: now,
        });
      }
      sessionStore.update(sessionId, { currentPage, pageTrail: trail });
    }

    if (sessionId && screenshot?.data && screenshot?.mimeType) {
      sessionStore.update(sessionId, {
        lastScreenshot: {
          mimeType: screenshot.mimeType,
          data: screenshot.data,
          capturedAt: new Date().toISOString(),
          url: snapshot.url || '',
        },
      });
    }

    const origin = new URL(req.url).origin || 'http://localhost:3000';
    const knowledge = new KnowledgeAdapter(origin);
    const model = new ModelAdapter(knowledge);
    const turnContext = { attachments, screenshot, actionFeedback };

    const accept = req.headers.get('Accept') || '';
    if (accept.includes('text/event-stream')) {
      let n = 1;
      let closed = false;
      const encoder = new TextEncoder();
      const stream = new ReadableStream({
        async start(controller) {
          try {
            for await (const event of model.streamResponse(
              message,
              effectiveMode,
              snapshot,
              sessionId,
              turnContext
            )) {
              if (closed) break;
              const data = `id: ${n++}\nevent: ${event.type}\ndata: ${JSON.stringify(event.payload)}\n\n`;
              try {
                controller.enqueue(encoder.encode(data));
              } catch {
                closed = true;
                break;
              }
            }
          } catch (err) {
            console.error('Stream error', err);
            if (!closed) {
              try {
                controller.error(err);
              } catch {
                // Controller already closed
              }
              closed = true;
            }
          } finally {
            if (!closed) {
              try {
                controller.close();
              } catch {
                // Controller already closed
              }
              closed = true;
            }
          }
        },
        cancel() {
          closed = true;
        },
      });

      return new Response(stream, {
        headers: {
          'Content-Type': 'text/event-stream; charset=utf-8',
          'Cache-Control': 'no-cache, no-transform',
          'Connection': 'keep-alive',
        },
      });
    }

    const events = await model.generateResponse(
      message,
      effectiveMode,
      snapshot,
      sessionId,
      turnContext
    );

    return NextResponse.json({ events });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
