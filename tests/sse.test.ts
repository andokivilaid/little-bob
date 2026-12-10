import { describe, it, expect } from 'vitest';
import { renderSafeMarkdown } from '../src/sdk/ui';
import { POST } from '../src/app/api/v1/messages/route';

describe('UI: renderSafeMarkdown', () => {
    it('escapes html properly (XSS)', () => {
        const input = '<script>alert("XSS")</script>';
        const output = renderSafeMarkdown(input);
        expect(output).not.toContain('<script>');
        expect(output).toContain('&lt;script&gt;');
    });

    it('renders basic markdown', () => {
        const input = '**bold** and `code`';
        const output = renderSafeMarkdown(input);
        expect(output).toContain('<strong>bold</strong>');
        expect(output).toContain('<code');
    });
});

describe('API: SSE streaming', () => {
    it('returns SSE stream when Accept header is text/event-stream', async () => {
        const req = new Request('http://localhost:3000/api/v1/messages', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'text/event-stream'
            },
            body: JSON.stringify({
                sessionId: 'test-session',
                message: 'Hello',
                mode: 'auto',
                snapshot: { documentId: 'd', navigationId: 'n', revision: 1, elements: [], path: '/' }
            })
        });

        const res = await POST(req);
        expect(res.headers.get('Content-Type')).toContain('text/event-stream');
        
        // Ensure it's a stream
        const body = res.body;
        expect(body).toBeInstanceOf(ReadableStream);
    });
});
