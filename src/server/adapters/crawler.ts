export interface CrawledPage {
  url: string;
  path: string;
  title: string;
  headings: string[];
  content: string;
  links: string[];
  interactiveSummary: string[];
}

export interface CrawlSiteOptions {
  maxPages?: number;
  maxDepth?: number;
}

const SKIP_EXTENSIONS = [
  '.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg', '.ico',
  '.css', '.js', '.mjs', '.woff', '.woff2', '.ttf', '.eot', '.map',
];

const SKIP_PATH_PREFIXES = ['/api/', '/_next/'];

const USER_AGENT = 'Mozilla/5.0 (compatible; WebsiteAgentCrawler/1.0)';
const FETCH_TIMEOUT_MS = 8000;

function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&#x27;/gi, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)));
}

function stripTags(html: string): string {
  return decodeHtmlEntities(html.replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

function getAttr(attrs: string, name: string): string | undefined {
  const regex = new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i');
  const match = attrs.match(regex);
  return match ? decodeHtmlEntities((match[1] ?? match[2] ?? match[3] ?? '').trim()) : undefined;
}

export function normalizeCrawlUrl(rawUrl: string, baseUrl?: string): string | null {
  try {
    const trimmed = rawUrl.trim();
    if (!trimmed || trimmed.startsWith('#')) return null;
    const lower = trimmed.toLowerCase();
    if (lower.startsWith('mailto:') || lower.startsWith('tel:') || lower.startsWith('javascript:') || lower.startsWith('data:')) {
      return null;
    }
    const parsed = baseUrl ? new URL(trimmed, baseUrl) : new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    parsed.hash = '';
    const pathname =
      parsed.pathname.length > 1 && parsed.pathname.endsWith('/')
        ? parsed.pathname.slice(0, -1)
        : parsed.pathname || '/';
    return `${parsed.origin}${pathname}${parsed.search}`;
  } catch {
    return null;
  }
}

export function shouldSkipUrl(urlStr: string): boolean {
  try {
    const parsed = new URL(urlStr);
    const pathname = parsed.pathname.toLowerCase();
    if (SKIP_PATH_PREFIXES.some(prefix => pathname.startsWith(prefix))) {
      return true;
    }
    return SKIP_EXTENSIONS.some(ext => pathname.endsWith(ext));
  } catch {
    return true;
  }
}

export class CrawlerAdapter {
  constructor() {}

  async crawl(url: string) {
    return this.crawlUrl(url);
  }

  public extractFromHtml(urlStr: string, html: string): CrawledPage {
    const parsedUrl = new URL(urlStr);
    const origin = parsedUrl.origin;
    const path = parsedUrl.pathname || '/';

    // Extract title
    const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const title = titleMatch ? stripTags(titleMatch[1]) : (path.split('/').filter(Boolean).pop() || 'Home');

    // Remove script, style, noscript, svg, and widget containers before extracting content/UI
    const cleanedHtml = html
      .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
      .replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, ' ')
      .replace(/<svg\b[^>]*>[\s\S]*?<\/svg>/gi, ' ')
      .replace(/<div\b[^>]*(?:data-website-agent|website-agent-widget)[^>]*>[\s\S]*?<\/div>/gi, ' ');

    // Extract h1-h3 headings
    const headings: string[] = [];
    const headingRegex = /<h([1-3])\b[^>]*>([\s\S]*?)<\/h\1>/gi;
    let hMatch: RegExpExecArray | null;
    while ((hMatch = headingRegex.exec(cleanedHtml)) !== null) {
      const text = stripTags(hMatch[2]);
      if (text && !headings.includes(text)) {
        headings.push(text);
      }
    }

    // Extract internal same-origin links
    const links: string[] = [];
    const linkSet = new Set<string>();
    const interactiveSummary: string[] = [];
    const interactiveSet = new Set<string>();

    const addInteractive = (item: string) => {
      if (item && !interactiveSet.has(item)) {
        interactiveSet.add(item);
        interactiveSummary.push(item);
      }
    };

    const anchorRegex = /<a\b([^>]*)>([\s\S]*?)<\/a>/gi;
    let aMatch: RegExpExecArray | null;
    while ((aMatch = anchorRegex.exec(cleanedHtml)) !== null) {
      const attrs = aMatch[1];
      const href = getAttr(attrs, 'href');
      const linkText = stripTags(aMatch[2]) || getAttr(attrs, 'aria-label') || '';
      if (!href) continue;

      const normalized = normalizeCrawlUrl(href, urlStr);
      if (normalized) {
        const linkOrigin = new URL(normalized).origin;
        if (linkOrigin === origin && !shouldSkipUrl(normalized)) {
          if (!linkSet.has(normalized)) {
            linkSet.add(normalized);
            links.push(normalized);
          }
        }
      }
      if (linkText) {
        addInteractive(`link: ${linkText} (${href})`);
      }
    }

    // Extract buttons
    const buttonRegex = /<button\b([^>]*)>([\s\S]*?)<\/button>/gi;
    let bMatch: RegExpExecArray | null;
    while ((bMatch = buttonRegex.exec(cleanedHtml)) !== null) {
      const attrs = bMatch[1];
      const btnText = stripTags(bMatch[2]) || getAttr(attrs, 'aria-label') || getAttr(attrs, 'name') || '';
      if (btnText) {
        addInteractive(`button: ${btnText}`);
      }
    }

    // Extract labels mapped by `for` attribute
    const labelsByFor = new Map<string, string>();
    const labelRegex = /<label\b([^>]*)>([\s\S]*?)<\/label>/gi;
    let lMatch: RegExpExecArray | null;
    while ((lMatch = labelRegex.exec(cleanedHtml)) !== null) {
      const attrs = lMatch[1];
      const labelText = stripTags(lMatch[2]);
      const forId = getAttr(attrs, 'for');
      if (forId && labelText) {
        labelsByFor.set(forId, labelText);
      } else if (labelText) {
        addInteractive(`label: ${labelText}`);
      }
    }

    // Extract inputs, selects, textareas
    const inputRegex = /<(input|select|textarea)\b([^>]*)>/gi;
    let iMatch: RegExpExecArray | null;
    while ((iMatch = inputRegex.exec(cleanedHtml)) !== null) {
      const tag = iMatch[1].toLowerCase();
      const attrs = iMatch[2];
      const type = (getAttr(attrs, 'type') || (tag === 'input' ? 'text' : tag)).toLowerCase();
      if (type === 'hidden') continue;

      const id = getAttr(attrs, 'id');
      const name = getAttr(attrs, 'name');
      const placeholder = getAttr(attrs, 'placeholder');
      const ariaLabel = getAttr(attrs, 'aria-label');
      const value = getAttr(attrs, 'value');
      const label = (id && labelsByFor.get(id)) || ariaLabel || placeholder || name || id || value || type;

      if (type === 'submit' || type === 'button') {
        addInteractive(`button: ${value || label}`);
      } else {
        addInteractive(`input[${type}]: ${label}`);
      }
    }

    // Prefer <main> or <article> if present for main text
    const mainMatch = cleanedHtml.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)
      || cleanedHtml.match(/<article\b[^>]*>([\s\S]*?)<\/article>/i)
      || cleanedHtml.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i);
    const bodyHtml = mainMatch ? mainMatch[1] : cleanedHtml;

    // Insert newlines around block elements to preserve readable structure
    const content = decodeHtmlEntities(
      bodyHtml
        .replace(/<\/(?:p|div|section|article|li|tr|h[1-6]|br|header|footer|nav)>/gi, '\n')
        .replace(/<(?:br|hr)\b[^>]*\/?>/gi, '\n')
        .replace(/<[^>]+>/g, ' ')
    )
      .split('\n')
      .map(line => line.replace(/\s+/g, ' ').trim())
      .filter(Boolean)
      .join('\n');

    return {
      url: normalizeCrawlUrl(urlStr) || urlStr,
      path,
      title,
      headings,
      content,
      links,
      interactiveSummary,
    };
  }

  public async crawlUrl(url: string): Promise<CrawledPage> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

    try {
      const res = await fetch(url, {
        headers: {
          'User-Agent': USER_AGENT,
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        },
        signal: controller.signal,
        redirect: 'follow',
      });

      if (!res.ok) {
        throw new Error(`HTTP ${res.status} fetching ${url}`);
      }

      const contentType = res.headers.get('content-type') || '';
      if (contentType && !contentType.includes('text/html') && !contentType.includes('application/xhtml+xml') && !contentType.includes('text/plain')) {
        throw new Error(`Unsupported content-type ${contentType} for ${url}`);
      }

      const html = await res.text();
      return this.extractFromHtml(res.url || url, html);
    } finally {
      clearTimeout(timer);
    }
  }

  public async discoverSitemapUrls(origin: string): Promise<string[]> {
    let targetOrigin: string;
    try {
      targetOrigin = new URL(origin).origin;
    } catch {
      return [];
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

    try {
      const res = await fetch(`${targetOrigin}/sitemap.xml`, {
        headers: { 'User-Agent': USER_AGENT },
        signal: controller.signal,
      });
      if (!res.ok) return [];
      const xml = await res.text();

      const urls: string[] = [];
      const seen = new Set<string>();
      const locRegex = /<loc>\s*([\s\S]*?)\s*<\/loc>/gi;
      let match: RegExpExecArray | null;
      while ((match = locRegex.exec(xml)) !== null) {
        const raw = decodeHtmlEntities(match[1].trim());
        const normalized = normalizeCrawlUrl(raw);
        if (!normalized) continue;
        try {
          if (new URL(normalized).origin === targetOrigin && !shouldSkipUrl(normalized) && !seen.has(normalized)) {
            seen.add(normalized);
            urls.push(normalized);
          }
        } catch {
          // Ignore invalid URL
        }
      }
      return urls;
    } catch {
      return [];
    } finally {
      clearTimeout(timer);
    }
  }

  public async crawlSite(
    origin: string,
    seedUrls: string[] = [],
    opts: CrawlSiteOptions = { maxPages: 20, maxDepth: 2 }
  ): Promise<CrawledPage[]> {
    const maxPages = opts.maxPages ?? 20;
    const maxDepth = opts.maxDepth ?? 2;
    const targetOrigin = new URL(origin).origin;

    const queue: Array<{ url: string; depth: number }> = [];
    const visited = new Set<string>();

    const enqueue = (rawUrl: string, depth: number) => {
      const normalized = normalizeCrawlUrl(rawUrl, targetOrigin);
      if (!normalized) return;
      try {
        if (new URL(normalized).origin !== targetOrigin) return;
      } catch {
        return;
      }
      if (shouldSkipUrl(normalized) || visited.has(normalized)) return;
      visited.add(normalized);
      queue.push({ url: normalized, depth });
    };

    enqueue(`${targetOrigin}/`, 0);
    for (const seed of seedUrls) {
      enqueue(seed, 0);
    }

    const sitemapUrls = await this.discoverSitemapUrls(targetOrigin);
    for (const smUrl of sitemapUrls) {
      enqueue(smUrl, 0);
    }

    const pages: CrawledPage[] = [];

    while (queue.length > 0 && pages.length < maxPages) {
      const current = queue.shift()!;
      try {
        const page = await this.crawlUrl(current.url);
        pages.push(page);

        if (current.depth < maxDepth) {
          for (const link of page.links) {
            enqueue(link, current.depth + 1);
          }
        }
      } catch {
        // Skip failed URLs gracefully
      }
    }

    return pages;
  }
}
