import { NextResponse } from 'next/server';
import { db } from '@/server/store';

export async function GET(req: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const job = db.getJobs().find(j => j.jobId === id);
  return NextResponse.json(job || { status: 'failed' });
}
