import { NextResponse } from 'next/server';
import { db } from '@/server/store';
import { KnowledgeAdapter } from '@/server/adapters/knowledge';

type PostBody =
  | {
      type: 'file';
      name: string;
      mimeType: string;
      data: string;
    }
  | {
      type: 'page';
      url: string;
      title?: string;
      content: string;
      headings?: string[];
      interactiveSummary?: string[];
    };

export async function GET() {
  return NextResponse.json({
    sources: db.getSources(),
    siteMap: db.getSiteMap(),
    fileSearchStoreName: db.getFileSearchStoreName() || null,
  });
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as PostBody;
    const requestOrigin = new URL(req.url).origin || 'http://localhost:3000';
    const knowledge = new KnowledgeAdapter(requestOrigin);

    if (body.type === 'file') {
      if (!body.name || !body.data) {
        return NextResponse.json({ error: 'Missing file name or data' }, { status: 400 });
      }
      const source = await knowledge.indexUploadedFile(
        body.name,
        body.mimeType || 'text/plain',
        body.data
      );
      return NextResponse.json({
        success: true,
        source,
        count: db.getSources().length,
      });
    }

    if (body.type === 'page') {
      if (!body.url || body.content === undefined) {
        return NextResponse.json({ error: 'Missing page url or content' }, { status: 400 });
      }
      const pageOrigin = new URL(body.url).origin;
      const pageKnowledge = new KnowledgeAdapter(pageOrigin);
      await pageKnowledge.crawlAndIndex(body.url, body.content, {
        title: body.title,
        headings: body.headings,
        interactiveSummary: body.interactiveSummary,
        sourceType: 'crawl',
      });
      const source = db.getSources().find(s => s.url === body.url) || null;
      return NextResponse.json({
        success: true,
        source,
        count: db.getSources().length,
      });
    }

    return NextResponse.json({ error: 'Invalid type; expected "file" or "page"' }, { status: 400 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to index knowledge';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE(req: Request) {
  try {
    const url = new URL(req.url);
    let id = url.searchParams.get('id');

    if (!id) {
      try {
        const body = (await req.json()) as { id?: string };
        id = body?.id || null;
      } catch {
        id = null;
      }
    }

    if (!id) {
      return NextResponse.json({ error: 'Missing source id' }, { status: 400 });
    }

    const requestOrigin = url.origin || 'http://localhost:3000';
    const knowledge = new KnowledgeAdapter(requestOrigin);
    const removed = await knowledge.removeSource(id);

    if (!removed) {
      return NextResponse.json({ error: 'Source not found' }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      count: db.getSources().length,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to remove source';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
