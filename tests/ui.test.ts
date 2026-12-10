import { describe, it, expect } from 'vitest';
import { renderSafeMarkdown } from '../src/sdk/ui';

describe('renderSafeMarkdown', () => {
  it('converts markdown lists cleanly without raw * characters', () => {
    const text = '* **Coverage:** 50,000 EUR\n* **Exclusions:** Space tourism';
    const html = renderSafeMarkdown(text);
    expect(html).toContain('<ul');
    expect(html).toContain('<li style="margin-bottom:4px;"><strong>Coverage:</strong> 50,000 EUR</li>');
    expect(html).toContain('<li style="margin-bottom:4px;"><strong>Exclusions:</strong> Space tourism</li>');
    expect(html).not.toContain('*');
    
    // exact output check
    expect(html).toBe('<ul style="margin:6px 0 6px 18px;padding:0;list-style:disc;"><li style="margin-bottom:4px;"><strong>Coverage:</strong> 50,000 EUR</li><li style="margin-bottom:4px;"><strong>Exclusions:</strong> Space tourism</li></ul>');
  });
});
