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

  setTimeout(async () => {
    const knowledge = new KnowledgeAdapter('http://localhost:3000');
    await knowledge.crawlAndIndex('http://localhost:3000/');
    await knowledge.crawlAndIndex('http://localhost:3000/conditions');
    await knowledge.crawlAndIndex('http://localhost:3000/faq');
    
    db.updateJob(jobId, j => {
      j.status = 'ready';
      j.counts.fetched = 3;
      j.counts.indexed = 3;
    });
  }, 2000);

  return NextResponse.json({ jobId, status: 'crawling' });
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const id = url.pathname.split('/').pop();
  const job = db.getJobs().find(j => j.jobId === id);
  return NextResponse.json(job || { status: 'failed' });
}
