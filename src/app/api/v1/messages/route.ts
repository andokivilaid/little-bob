import { NextResponse } from 'next/server';
import { KnowledgeAdapter } from '@/server/adapters/knowledge';
import { ModelAdapter } from '@/server/adapters/model';

export async function POST(req: Request) {
  try {
    const { sessionId, message, mode, snapshot } = await req.json();
    
    const origin = new URL(req.url).origin || 'http://localhost:3000';
    const knowledge = new KnowledgeAdapter(origin);
    const model = new ModelAdapter(knowledge);
    
    const events = await model.generateResponse(message, mode, snapshot, sessionId);
    
    return NextResponse.json({ events });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
