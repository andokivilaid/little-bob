export class CrawlerAdapter {
  constructor() {}
  async crawl(url: string) {
    return { url, content: "Crawled content" };
  }
}
