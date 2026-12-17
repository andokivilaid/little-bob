import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { db } from '@/server/store';
import { KnowledgeAdapter } from '@/server/adapters/knowledge';

export async function POST(req: Request) {
  const jobId = `job_${crypto.randomUUID()}`;

  let body: { origin?: string; urls?: string[]; maxPages?: number } = {};
  try {
    const text = await req.text();
    if (text.trim()) {
      body = JSON.parse(text);
    }
  } catch {
    body = {};
  }

  const requestOrigin = new URL(req.url).origin || 'http://localhost:3000';
  const targetOrigin = body.origin || requestOrigin;
  const seedUrls = Array.isArray(body.urls) ? body.urls : [];
  const maxPages = typeof body.maxPages === 'number' && body.maxPages > 0 ? body.maxPages : 20;

  db.addJob({
    jobId,
    status: 'crawling',
    counts: { discovered: seedUrls.length, fetched: 0, indexed: 0, skipped: 0, failed: 0 },
  });

  const runCrawl = async () => {
    try {
      const knowledge = new KnowledgeAdapter(targetOrigin);
      const result = await knowledge.crawlOrigin(targetOrigin, seedUrls, { maxPages, maxDepth: 2 });

      db.updateJob(jobId, j => {
        j.status = 'ready';
        j.counts = {
          discovered: result.discovered,
          fetched: result.fetched,
          indexed: result.indexed,
          skipped: result.skipped,
          failed: result.failed,
        };
      });
    } catch {
      db.updateJob(jobId, j => {
        j.status = 'failed';
      });
    }
  };

  void runCrawl();

  return NextResponse.json({ jobId, status: 'crawling' });
}
