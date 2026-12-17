import { NextResponse } from 'next/server';

const MAX_SPEAK_CHARS = 1500;

/**
 * Strip HTML tags, markdown syntax, links, and extra whitespace to produce
 * clean, speakable plain text capped at 1500 characters.
 */
export function stripMarkdownAndHtml(input: string): string {
  if (!input || typeof input !== 'string') return '';

  let cleaned = input
    // Remove code blocks
    .replace(/```[\s\S]*?```/g, ' ')
    // Replace inline code with its inner text
    .replace(/`([^`]+)`/g, '$1')
    // Replace markdown images with alt text
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    // Replace markdown links with link text
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    // Remove HTML tags
    .replace(/<[^>]+>/g, ' ')
    // Remove markdown headings, blockquotes, list markers, bold/italic/strike
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    .replace(/^\s{0,3}>\s?/gm, '')
    .replace(/^\s*[-*+]\s+/gm, '')
    .replace(/^\s*\d+\.\s+/gm, '')
    .replace(/(\*\*|__|\*|_|~~)/g, '')
    // Collapse whitespace
    .replace(/\s+/g, ' ')
    .trim();

  if (cleaned.length > MAX_SPEAK_CHARS) {
    cleaned = cleaned.slice(0, MAX_SPEAK_CHARS).trimEnd();
  }
  return cleaned;
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const rawText = typeof body?.text === 'string' ? body.text : '';
    const voiceName = typeof body?.voiceName === 'string' ? body.voiceName : '';
    const rateNum = typeof body?.rate === 'number' && Number.isFinite(body.rate) ? body.rate : 1.0;
    const rate = Math.min(4, Math.max(0.25, rateNum));

    const cleanText = stripMarkdownAndHtml(rawText);

    return NextResponse.json({
      mode: 'browser_tts',
      cleanText,
      voiceName,
      rate,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Invalid request' }, { status: 400 });
  }
}
