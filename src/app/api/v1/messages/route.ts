import { NextResponse } from 'next/server';
import { KnowledgeAdapter } from '@/server/adapters/knowledge';
import { ModelAdapter } from '@/server/adapters/model';

export async function POST(req: Request) {
  try {
    const { sessionId, message, mode, snapshot } = await req.json();
    
    // Hardcoded origin for demo
    const knowledge = new KnowledgeAdapter('http://localhost:3000');
    const model = new ModelAdapter(knowledge);
    
    const events = await model.generateResponse(message, mode, snapshot);
    
    return NextResponse.json({ events });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
