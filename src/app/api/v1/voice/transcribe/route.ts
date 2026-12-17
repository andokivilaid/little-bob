import { NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';

const DEFAULT_TRANSCRIPTION_MODEL = process.env.GEMINI_VOICE_MODEL || 'gemini-2.5-flash';

export async function POST(req: Request) {
  try {
    let audioBase64 = '';
    let mimeType = 'audio/webm';

    const contentType = req.headers.get('content-type') || '';
    if (contentType.includes('multipart/form-data')) {
      const formData = await req.formData();
      const file = formData.get('audio') ?? formData.get('file');
      if (file && typeof file !== 'string') {
        const arrayBuf = await file.arrayBuffer();
        audioBase64 = Buffer.from(arrayBuf).toString('base64');
        mimeType = file.type || mimeType;
      } else if (typeof file === 'string') {
        audioBase64 = file;
      }
      const formMime = formData.get('mimeType');
      if (typeof formMime === 'string' && formMime) {
        mimeType = formMime;
      }
    } else {
      const body = await req.json();
      audioBase64 = typeof body?.audio === 'string' ? body.audio : '';
      mimeType = typeof body?.mimeType === 'string' && body.mimeType ? body.mimeType : mimeType;
    }

    if (!audioBase64) {
      return NextResponse.json(
        { error: 'Missing audio payload', fallback: 'web_speech' },
        { status: 400 }
      );
    }

    // Strip optional data URL prefix
    const commaIdx = audioBase64.indexOf(',');
    if (audioBase64.startsWith('data:') && commaIdx !== -1) {
      audioBase64 = audioBase64.slice(commaIdx + 1);
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || process.env.NODE_ENV === 'test') {
      return NextResponse.json({
        error: 'Gemini transcription unavailable in current environment',
        fallback: 'web_speech',
      });
    }

    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model: DEFAULT_TRANSCRIPTION_MODEL,
      contents: [
        {
          role: 'user',
          parts: [
            { text: 'Transcribe the following spoken audio accurately into plain text. Return only the transcription with no extra commentary.' },
            { inlineData: { data: audioBase64, mimeType } },
          ],
        },
      ],
    });

    const text = (response.text || '').trim();
    return NextResponse.json({ text, provider: 'gemini' });
  } catch (err: any) {
    return NextResponse.json({
      error: err?.message || 'Transcription failed',
      fallback: 'web_speech',
    });
  }
}
