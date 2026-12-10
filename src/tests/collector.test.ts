import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { collectSnapshot, setConfig, resetNavigation } from '../sdk/collector';

describe('Collector', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
    resetNavigation();
  });
  
  afterEach(() => {
    setConfig({});
  });

  it('strips excluded elements from mainText and elements', () => {
    setConfig({ excludeSelectors: '.private-notes' });
    
    document.body.innerHTML = `
      <div id="content">
        <h1>Welcome</h1>
        <p>Public text</p>
        <div class="private-notes">
           <p>Secret notes</p>
           <input type="text" id="secret-input" value="secret" />
        </div>
        <input type="text" id="public-input" value="public" />
      </div>
    `;

    const snapshot = collectSnapshot();
    
    expect(snapshot.mainText).toContain('Welcome');
    expect(snapshot.mainText).toContain('Public text');
    expect(snapshot.mainText).not.toContain('Secret notes');
    
    const elementIds = snapshot.elements.map(e => e.elementId || e.tag);
    
    expect(snapshot.elements.some(e => e.label === 'public-input')).toBe(true);
    expect(snapshot.elements.some(e => e.label === 'secret-input')).toBe(false);
  });
});
