import { NextResponse } from 'next/server';
import { db } from '@/server/store';
import { KnowledgeAdapter } from '@/server/adapters/knowledge';

export async function POST(req: Request) {
  const jobId = `job_${crypto.randomUUID()}`;
  
  db.addJob({
    jobId,
    status: 'crawling',
    counts: { discovered: 3, fetched: 0, indexed: 0, skipped: 0, failed: 0 }
  });

  const origin = new URL(req.url).origin || 'http://localhost:3000';

  setTimeout(async () => {
    const knowledge = new KnowledgeAdapter(origin);
    await knowledge.crawlAndIndex(`${origin}/`);
    await knowledge.crawlAndIndex(`${origin}/conditions`);
    await knowledge.crawlAndIndex(`${origin}/faq`);
    
    db.updateJob(jobId, j => {
      j.status = 'ready';
      j.counts.fetched = 3;
      j.counts.indexed = 3;
    });
  }, 2000);

  return NextResponse.json({ jobId, status: 'crawling' });
}
