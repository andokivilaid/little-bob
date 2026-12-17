import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { CrawlerAdapter } from '../src/server/adapters/crawler';
import { FileSearchAdapter } from '../src/server/adapters/fileSearch';
import { KnowledgeAdapter } from '../src/server/adapters/knowledge';
import { db } from '../src/server/store';
import { GET as knowledgeGET, POST as knowledgePOST, DELETE as knowledgeDELETE } from '../src/app/api/v1/admin/knowledge/route';
import { POST as crawlJobsPOST } from '../src/app/api/v1/admin/crawl-jobs/route';

describe('Wave 2A: RAG & Crawler', () => {
  beforeEach(() => {
    for (const src of [...db.getSources()]) {
      db.removeSource(src.sourceId);
    }
    db.setFileSearchStoreName(undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  describe('SSRF Guard', () => {
    it('blocks internal IPs and file protocol while allowing allowedOrigin and public URLs', () => {
      const adapter = new KnowledgeAdapter('https://app.example.com');
      expect(() => adapter.validateCrawlUrl('http://127.0.0.1/admin')).toThrow('SSRF');
      expect(() => adapter.validateCrawlUrl('http://localhost:8080/secret')).toThrow('SSRF');
      expect(() => adapter.validateCrawlUrl('http://[::1]/secret')).toThrow('SSRF');
      expect(() => adapter.validateCrawlUrl('http://10.0.0.5/internal')).toThrow('SSRF');
      expect(() => adapter.validateCrawlUrl('http://172.16.0.1/internal')).toThrow('SSRF');
      expect(() => adapter.validateCrawlUrl('http://172.31.255.254/internal')).toThrow('SSRF');
      expect(() => adapter.validateCrawlUrl('http://192.168.1.1/router')).toThrow('SSRF');
      expect(() => adapter.validateCrawlUrl('http://169.254.169.254/latest/meta-data')).toThrow('SSRF');
      expect(() => adapter.validateCrawlUrl('file:///etc/passwd')).toThrow('SSRF');

      expect(adapter.validateCrawlUrl('https://app.example.com/conditions')).toBe(true);
      expect(adapter.validateCrawlUrl('https://docs.example.org/guide')).toBe(true);
    });
  });

  describe('CrawlerAdapter HTML extraction, sitemap & BFS', () => {
    it('extracts title, headings, cleaned main text, same-origin links, and interactiveSummary', () => {
      const crawler = new CrawlerAdapter();
      const html = `
        <!doctype html>
        <html>
          <head>
            <title>Travel Policy &amp; Coverage</title>
            <style>.hidden { display: none; }</style>
            <script>window.__SECRET__ = "ignore me";</script>
          </head>
          <body>
            <div id="website-agent-widget">Chat widget text should be stripped</div>
            <main>
              <h1>Travel Insurance</h1>
              <h2>Medical Coverage</h2>
              <h3>Exclusions</h3>
              <p>We cover emergency medical care up to 50,000 EUR.</p>
              <svg><text>Ignore SVG</text></svg>
              <noscript>Enable JS</noscript>
              <a href="/quote">Get a Quote</a>
              <a href="https://example.com/faq#top">FAQ</a>
              <a href="https://external.org/other">External</a>
              <a href="/logo.png">Logo Asset</a>
              <form>
                <label for="dest">Destination</label>
                <input id="dest" type="text" placeholder="Country" />
                <button type="submit">Calculate</button>
              </form>
            </main>
          </body>
        </html>
      `;

      const page = crawler.extractFromHtml('https://example.com/conditions', html);

      expect(page.title).toBe('Travel Policy & Coverage');
      expect(page.headings).toEqual(['Travel Insurance', 'Medical Coverage', 'Exclusions']);
      expect(page.content).toContain('We cover emergency medical care up to 50,000 EUR.');
      expect(page.content).not.toContain('window.__SECRET__');
      expect(page.content).not.toContain('Ignore SVG');
      expect(page.content).not.toContain('Chat widget text should be stripped');
      expect(page.links).toEqual(['https://example.com/quote', 'https://example.com/faq']);
      expect(page.interactiveSummary).toEqual(
        expect.arrayContaining([
          'link: Get a Quote (/quote)',
          'link: FAQ (https://example.com/faq#top)',
          'input[text]: Destination',
          'button: Calculate',
        ])
      );
    });

    it('parses sitemap.xml and filters to same-origin non-asset URLs', async () => {
      const crawler = new CrawlerAdapter();
      const sitemapXml = `
        <?xml version="1.0" encoding="UTF-8"?>
        <urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
          <url><loc>https://example.com/</loc></url>
          <url><loc>https://example.com/conditions</loc></url>
          <url><loc>https://example.com/assets/hero.png</loc></url>
          <url><loc>https://other-site.com/page</loc></url>
        </urlset>
      `;

      vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
        new Response(sitemapXml, { status: 200, headers: { 'content-type': 'application/xml' } })
      );

      const urls = await crawler.discoverSitemapUrls('https://example.com');
      expect(urls).toEqual(['https://example.com/', 'https://example.com/conditions']);
    });

    it('crawlSite performs BFS deduplication and skips binary assets and /api/ or /_next/', async () => {
      const crawler = new CrawlerAdapter();

      vi.spyOn(crawler, 'discoverSitemapUrls').mockResolvedValue(['https://example.com/faq']);
      const crawlUrlSpy = vi.spyOn(crawler, 'crawlUrl').mockImplementation(async (url: string) => {
        if (url === 'https://example.com/') {
          return {
            url,
            path: '/',
            title: 'Home',
            headings: ['Home'],
            content: 'Welcome home',
            links: [
              'https://example.com/about',
              'https://example.com/faq', // duplicate of sitemap
              'https://example.com/styles.css',
              'https://example.com/api/health',
              'https://example.com/_next/static/chunk.js',
            ],
            interactiveSummary: [],
          };
        }
        return {
          url,
          path: new URL(url).pathname,
          title: 'Subpage',
          headings: [],
          content: `Content for ${url}`,
          links: ['https://example.com/'],
          interactiveSummary: [],
        };
      });

      const pages = await crawler.crawlSite('https://example.com', ['https://example.com/pricing'], {
        maxPages: 10,
        maxDepth: 2,
      });

      const crawledUrls = pages.map(p => p.url);
      expect(crawledUrls).toEqual([
        'https://example.com/',
        'https://example.com/pricing',
        'https://example.com/faq',
        'https://example.com/about',
      ]);
      expect(crawlUrlSpy).toHaveBeenCalledTimes(4);
    });
  });

  describe('FileSearchAdapter', () => {
    it('is disabled in test mode even when GEMINI_API_KEY is set', () => {
      vi.stubEnv('GEMINI_API_KEY', 'test-key');
      const adapter = new FileSearchAdapter();
      expect(adapter.isEnabled()).toBe(false);
    });

    it('creates store, uploads content with polling, and deletes documents when enabled', async () => {
      const getStore = vi.fn().mockRejectedValue(new Error('not found'));
      const createStore = vi.fn().mockResolvedValue({ name: 'fileSearchStores/store-123' });
      const uploadToFileSearchStore = vi.fn().mockResolvedValue({
        name: 'operations/op-1',
        done: false,
      });
      const getOperation = vi.fn().mockResolvedValue({
        name: 'operations/op-1',
        done: true,
        response: { documentName: 'fileSearchStores/store-123/documents/doc-456' },
      });
      const deleteDoc = vi.fn().mockResolvedValue(undefined);

      const mockClient = {
        fileSearchStores: {
          get: getStore,
          create: createStore,
          uploadToFileSearchStore,
          documents: { delete: deleteDoc },
        },
        operations: { get: getOperation },
      } as any;

      const adapter = new FileSearchAdapter(mockClient);
      vi.spyOn(adapter, 'isEnabled').mockReturnValue(true);

      const uploadRes = await adapter.uploadContent('Policy', '# Policy\nText', 'text/markdown');
      expect(createStore).toHaveBeenCalledOnce();
      expect(db.getFileSearchStoreName()).toBe('fileSearchStores/store-123');
      expect(uploadToFileSearchStore).toHaveBeenCalledOnce();
      expect(getOperation).toHaveBeenCalledOnce();
      expect(uploadRes).toEqual({
        storeName: 'fileSearchStores/store-123',
        documentName: 'fileSearchStores/store-123/documents/doc-456',
      });

      const deleted = await adapter.deleteDocument('fileSearchStores/store-123/documents/doc-456');
      expect(deleted).toBe(true);
      expect(deleteDoc).toHaveBeenCalledWith({
        name: 'fileSearchStores/store-123/documents/doc-456',
      });
    });
  });

  describe('KnowledgeAdapter uploads, removal, and search', () => {
    it('indexes uploaded text and binary files and enforces 5MB limit', async () => {
      const mockFileSearch = new FileSearchAdapter();
      vi.spyOn(mockFileSearch, 'isEnabled').mockReturnValue(true);
      const uploadSpy = vi.spyOn(mockFileSearch, 'uploadContent').mockResolvedValue({
        storeName: 'fileSearchStores/store-1',
        documentName: 'fileSearchStores/store-1/documents/doc-1',
      });
      const deleteSpy = vi.spyOn(mockFileSearch, 'deleteDocument').mockResolvedValue(true);

      const knowledge = new KnowledgeAdapter('http://localhost:3000', mockFileSearch);

      const mdBase64 = Buffer.from('# Claims Guide\nSubmit receipts within 30 days.', 'utf-8').toString('base64');
      const textRecord = await knowledge.indexUploadedFile('claims.md', 'text/markdown', mdBase64);
      expect(textRecord.sourceType).toBe('upload');
      expect(textRecord.url).toBe('upload://claims.md');
      expect(textRecord.content).toContain('Submit receipts within 30 days.');
      expect(textRecord.geminiDocumentName).toBe('fileSearchStores/store-1/documents/doc-1');

      const pdfBase64 = Buffer.from('%PDF-1.4 fake binary', 'utf-8').toString('base64');
      const pdfRecord = await knowledge.indexUploadedFile('brochure.pdf', 'application/pdf', pdfBase64);
      expect(pdfRecord.sourceType).toBe('upload');
      expect(pdfRecord.content).toContain('[Uploaded binary file: brochure.pdf');
      expect(uploadSpy).toHaveBeenCalledTimes(2);

      const tooBig = Buffer.alloc(5 * 1024 * 1024 + 1, 65).toString('base64');
      await expect(knowledge.indexUploadedFile('huge.txt', 'text/plain', tooBig)).rejects.toThrow('5MB');

      const removed = await knowledge.removeSource(textRecord.sourceId);
      expect(removed).toBe(true);
      expect(deleteSpy).toHaveBeenCalledWith('fileSearchStores/store-1/documents/doc-1');
      expect(db.getSources().some(s => s.sourceId === textRecord.sourceId)).toBe(false);
    });

    it('ranks phrase, title, and heading matches accurately in search', async () => {
      const knowledge = new KnowledgeAdapter('http://localhost:3000');
      await knowledge.crawlAndIndex('http://localhost:3000/conditions');
      await knowledge.crawlAndIndex('http://localhost:3000/faq');

      const faqResults = knowledge.search('Do you cover space tourism?');
      expect(faqResults.length).toBe(2);
      expect(faqResults[0].url).toContain('/faq');

      const policyResults = knowledge.search('space tourism exclusions');
      expect(policyResults.length).toBeGreaterThan(0);
      expect(policyResults[0].url).toContain('/conditions');
    });
  });

  describe('Admin knowledge and crawl-jobs routes', () => {
    it('supports GET, POST, and DELETE on /api/v1/admin/knowledge', async () => {
      const postRes = await knowledgePOST(
        new Request('http://localhost:3000/api/v1/admin/knowledge', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            type: 'page',
            url: 'http://localhost:3000/pricing',
            title: 'Pricing Plans',
            content: 'Basic plan costs 19 EUR per trip.',
            headings: ['Pricing Plans'],
            interactiveSummary: ['button: Choose Basic'],
          }),
        })
      );
      const postData = await postRes.json();
      expect(postRes.status).toBe(200);
      expect(postData.success).toBe(true);
      expect(postData.source.url).toBe('http://localhost:3000/pricing');

      const getRes = await knowledgeGET();
      const getData = await getRes.json();
      expect(getData.sources.some((s: any) => s.url === 'http://localhost:3000/pricing')).toBe(true);
      expect(getData.siteMap.some((e: any) => e.path === '/pricing')).toBe(true);

      const delRes = await knowledgeDELETE(
        new Request(`http://localhost:3000/api/v1/admin/knowledge?id=${encodeURIComponent(postData.source.sourceId)}`, {
          method: 'DELETE',
        })
      );
      expect(delRes.status).toBe(200);
    });

    it('handles empty body gracefully on /api/v1/admin/crawl-jobs', async () => {
      const res = await crawlJobsPOST(
        new Request('http://localhost:3000/api/v1/admin/crawl-jobs', { method: 'POST' })
      );
      const data = await res.json();
      expect(res.status).toBe(200);
      expect(data.jobId).toMatch(/^job_/);
      expect(data.status).toBe('crawling');
    });
  });
});
