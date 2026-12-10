import { db } from '../store';
import crypto from 'crypto';

export class KnowledgeAdapter {
  private allowedOrigin: string;

  constructor(allowedOrigin: string) {
    this.allowedOrigin = allowedOrigin;
  }

  public validateCrawlUrl(urlStr: string) {
    const url = new URL(urlStr);
    
    if (url.origin === this.allowedOrigin) return true;
    
    // SSRF Guard
    if (
      url.hostname === '127.0.0.1' || 
      url.hostname === 'localhost' || 
      url.hostname === '::1' ||
      url.hostname.startsWith('10.') || 
      url.hostname.startsWith('172.16.') || 
      url.hostname.startsWith('192.168.') ||
      url.hostname === '169.254.169.254'
    ) {
      throw new Error("SSRF Protection: Blocked internal IP.");
    }
    if (url.protocol === 'file:') {
      throw new Error("SSRF Protection: Blocked file protocol.");
    }
    return true;
  }

  public async crawlAndIndex(urlStr: string, htmlContent?: string) {
    this.validateCrawlUrl(urlStr);
    
    let content = htmlContent || '';
    if (!content) {
      // Mock fetch for demo site static seed
      if (urlStr.includes('/conditions')) {
        content = "Travel Insurance Policy Conditions\nEdition 2026.2\nEffective 1 January 2026\n\n## Coverage Limits\nWe cover up to 50,000 EUR for medical.\n\n## Exclusions\nWe do not cover space tourism, unattended baggage, undeclared pre-existing conditions, professional/extreme sports without add-on, travel to sanctioned/advisory zones.\n\n## Claims\nProcess is fast.";
      } else if (urlStr.includes('/faq')) {
        content = "FAQ\nQ: Do you cover space tourism?\nA: No.";
      } else {
        content = "General Nordic Travel Insurance Info.";
      }
    }

    const hash = crypto.createHash('sha256').update(content).digest('hex');
    const existing = db.getSources().find(s => s.url === urlStr);
    if (existing && existing.hash === hash) {
      return false; // Deduplicated
    }

    db.addSource({
      sourceId: crypto.randomUUID(),
      url: urlStr,
      title: urlStr.split('/').pop() || 'Home',
      content,
      edition: '2026.2',
      effectiveDate: '2026-01-01',
      fetchedAt: new Date().toISOString(),
      hash
    });
    
    return true;
  }

  public search(query: string) {
    const sources = db.getSources();
    const q = query.toLowerCase();
    const stopWords = new Set(['do', 'does', 'did', 'you', 'your', 'we', 'our', 'the', 'a', 'an', 'to', 'of', 'in', 'on', 'for', 'with', 'about', 'is', 'are', 'was', 'were', 'be', 'can', 'could', 'would', 'should', 'cover', 'coverage', 'what', 'where', 'when', 'how', 'why', 'tell', 'me', 'please', 'it', 'this', 'that', 'and', 'or', 'not', 'have', 'has']);
    
    const words = q.split(/\W+/).filter(w => w.length >= 3 && !stopWords.has(w));
    if (words.length === 0) return [];

    const results = sources.map(s => {
      let score = 0;
      if (s.content.toLowerCase().includes(q)) score += 10;
      if (s.title.toLowerCase().includes(q)) score += 5;
      
      words.forEach(w => {
        if (s.content.toLowerCase().includes(w)) score += 1;
      });
      
      return { ...s, score };
    }).filter(s => {
      if (s.score <= 0) return false;
      return words.some(w => s.content.toLowerCase().includes(w) || s.title.toLowerCase().includes(w));
    }).sort((a, b) => b.score - a.score);
    
    return results;
  }
}
