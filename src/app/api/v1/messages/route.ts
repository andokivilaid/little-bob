import { NextResponse } from 'next/server';
import { KnowledgeAdapter } from '@/server/adapters/knowledge';
import { ModelAdapter } from '@/server/adapters/model';
import crypto from 'crypto';

export const maxDuration = 300;


export async function POST(req: Request) {
  try {
    const { sessionId, message, mode, snapshot: rawSnapshot } = await req.json();
    const snapshot = Object.assign({ documentId: "doc_1", navigationId: "nav_1", revision: 1, url: "", origin: "", path: "/", title: "", language: "en", headings: [], mainText: "", elements: [], forms: [] }, rawSnapshot || {});
    
    const origin = new URL(req.url).origin || 'http://localhost:3000';
    const knowledge = new KnowledgeAdapter(origin);
    const model = new ModelAdapter(knowledge);
    
    const accept = req.headers.get('Accept') || '';
    if (accept.includes('text/event-stream')) {
       let n = 1;
       const encoder = new TextEncoder();
       const stream = new ReadableStream({
           async start(controller) {
               try {
                   for await (const event of model.streamResponse(message, mode, snapshot, sessionId)) {
                       const data = `id: ${n++}\nevent: ${event.type}\ndata: ${JSON.stringify(event.payload)}\n\n`;
                       controller.enqueue(encoder.encode(data));
                   }
               } catch(err) {
                   console.error("Stream error", err);
                   controller.error(err);
               } finally {
                   controller.close();
               }
           }
       });

       return new Response(stream, {
           headers: {
               'Content-Type': 'text/event-stream; charset=utf-8',
               'Cache-Control': 'no-cache, no-transform',
               'Connection': 'keep-alive',
           }
       });
    }

    const events = await model.generateResponse(message, mode, snapshot, sessionId);
    
    return NextResponse.json({ events });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
