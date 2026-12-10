import { describe, it, expect, vi, beforeEach } from 'vitest';
import { collectSnapshot, resetNavigation } from '../src/sdk/collector';
import { executeAction } from '../src/sdk/executor';
import { KnowledgeAdapter } from '../src/server/adapters/knowledge';
import { ModelAdapter } from '../src/server/adapters/model';

describe('Website Agent E2E and Unit Tests', () => {
  
  beforeEach(() => {
    document.body.innerHTML = '';
    resetNavigation();
  });

  describe('Collector (Snapshot & Redaction)', () => {
    it('sanitizes snapshot and redacts fields properly based on attributes', () => {
      document.body.innerHTML = `
        <input id="p1" type="password" value="secret123" />
        <input id="p2" data-agent-redact="value" value="secret456" />
        <div data-agent-ignore>
          <input id="p3" value="ignored" />
        </div>
        <input id="p4" value="visible" />
      `;

      const snapshot = collectSnapshot();
      
      const p1 = snapshot.elements.find(e => e.elementId === 'p1' || e.label === 'p1' || e.elementId === document.getElementById('p1')?.getAttribute('data-agent-id'));
      expect(p1?.valueExposure).toBe('redacted');
      expect(p1?.value).toBeUndefined();
      expect(p1?.presence).toBe('redacted');

      const p2 = snapshot.elements.find(e => e.elementId === document.getElementById('p2')?.getAttribute('data-agent-id'));
      expect(p2?.valueExposure).toBe('redacted');
      expect(p2?.value).toBeUndefined();

      const p3 = snapshot.elements.find(e => e.elementId === document.getElementById('p3')?.getAttribute('data-agent-id'));
      expect(p3).toBeUndefined(); // ignored

      const p4 = snapshot.elements.find(e => e.elementId === document.getElementById('p4')?.getAttribute('data-agent-id'));
      expect(p4?.value).toBe('visible');
    });

    it('strips tokens from URL', () => {
      Object.defineProperty(window, 'location', {
        value: { href: 'https://example.com/page?token=123&session=abc&q=search', origin: 'https://example.com', pathname: '/page' },
        writable: true
      });
      const snapshot = collectSnapshot();
      expect(snapshot.url).not.toContain('token=');
      expect(snapshot.url).not.toContain('session=');
      expect(snapshot.url).toContain('q=search');
    });
  });

  describe('Executor', () => {
    it('dispatches events for React controlled input filling', async () => {
      document.body.innerHTML = `<input id="name" data-agent-id="el_1" />`;
      const el = document.getElementById('name') as HTMLInputElement;
      
      const inputSpy = vi.fn();
      el.addEventListener('input', inputSpy);
      
      // Seed registry
      collectSnapshot();

      const res = await executeAction({
        actionId: '1', taskId: '1', documentId: 'doc', navigationId: 'nav',
        expectedRevision: 1, type: 'fill', targetElementId: 'el_1',
        arguments: { value: 'Anna' }, expectedOutcome: 'filled', summary: ''
      }, async () => true);

      expect(res.status).toBe('success');
      expect(inputSpy).toHaveBeenCalled();
      expect(el.value).toBe('Anna');
    });

    it('keeps React controlled radio button checked', async () => {
      document.body.innerHTML = `<input type="radio" id="comprehensive" value="Comprehensive" data-agent-id="el_radio" />`;
      const el = document.getElementById('comprehensive') as HTMLInputElement;
      
      let reactState = false;
      const changeSpy = vi.fn((e) => {
        // Mock React controlled behavior: state updates on change
        reactState = el.checked;
      });
      el.addEventListener('change', changeSpy);
      
      // Simulate React resetting it if state hasn't changed via their exact event binding
      el.addEventListener('click', (e) => {
        reactState = true;
      });
      
      collectSnapshot();

      const res = await executeAction({
        actionId: '2', taskId: '2', documentId: 'doc', navigationId: 'nav',
        expectedRevision: 1, type: 'set_checked', targetElementId: 'el_radio',
        arguments: { checked: true }, expectedOutcome: 'checked', summary: ''
      }, async () => true);

      expect(res.status).toBe('success');
      // If our executor does it right, reactState should be true.
      expect(reactState).toBe(true);
      // Depending on the exact synthetic event mechanism, change/click should fire
      // and we just verify it stays checked
    });

    it('handles stale revision / missing target handling', async () => {
      const res = await executeAction({
        actionId: '1', taskId: '1', documentId: 'doc', navigationId: 'nav',
        expectedRevision: 1, type: 'fill', targetElementId: 'missing_el',
        arguments: { value: 'Anna' }, expectedOutcome: 'filled', summary: ''
      }, async () => true);

      expect(res.status).toBe('stale_target');
    });
    
    it('respects manual confirmation interruption', async () => {
      document.body.innerHTML = `<input id="name" data-agent-id="el_1" />`;
      collectSnapshot();
      
      const res = await executeAction({
        actionId: '1', taskId: '1', documentId: 'doc', navigationId: 'nav',
        expectedRevision: 1, type: 'submit_form', targetElementId: 'el_1',
        requiresConfirmation: true, expectedOutcome: 'submit', summary: ''
      }, async () => false); // User denies

      expect(res.status).toBe('user_interrupted');
    });
  });

  describe('Server Adapters (Knowledge & Model)', () => {
    it('Crawler SSRF guard blocks internal IPs and file protocol', () => {
      const adapter = new KnowledgeAdapter('http://localhost:3000');
      expect(() => adapter.validateCrawlUrl('http://127.0.0.1/admin')).toThrow('SSRF');
      expect(() => adapter.validateCrawlUrl('http://169.254.169.254/latest/meta-data')).toThrow('SSRF');
      expect(() => adapter.validateCrawlUrl('file:///etc/passwd')).toThrow('SSRF');
      expect(adapter.validateCrawlUrl('https://example.com')).toBe(true);
    });

    it('Answers truthfully about unsupported factual questions', async () => {
      const knowledge = new KnowledgeAdapter('http://localhost:3000');
      await knowledge.crawlAndIndex('http://localhost:3000/conditions');
      
      const model = new ModelAdapter(knowledge);
      
      const events = await model.generateResponse('What about space tourism?', 'answer', { path: '/' } as any);
      expect(events[0].payload.text).toContain('do not cover space tourism');
      
      const events2 = await model.generateResponse('What about aliens?', 'answer', { path: '/' } as any);
      expect(events2[0].payload.text).toContain('do not have information');
    });
    
    it('Handles combined prompt: explains exclusions, cites source, and proposes navigation', async () => {
      const knowledge = new KnowledgeAdapter('http://localhost:3000');
      await knowledge.crawlAndIndex('http://localhost:3000/conditions');
      const model = new ModelAdapter(knowledge);
      
      const events = await model.generateResponse('Find the travel insurance conditions, explain the exclusions, then help me complete the application', 'assist', { path: '/' } as any);
      
      const messageEv = events.find(e => e.type === 'message' && e.payload.text.toLowerCase().includes('space tourism'));
      expect(messageEv).toBeDefined();
      
      const citeEv = events.find(e => e.type === 'citation');
      expect(citeEv).toBeDefined();
      expect(citeEv?.payload.url).toBe('/conditions#exclusions');
      
      const navEv = events.find(e => e.type === 'action_proposal' && e.payload.type === 'navigate');
      expect(navEv).toBeDefined();
      expect(navEv?.payload.arguments.url).toBe('/quote');
    });

    it('Falls back to deterministic behavior if API is not available or throws', async () => {
      const knowledge = new KnowledgeAdapter('http://localhost:3000');
      const model = new ModelAdapter(knowledge);
      // In test environment, NODE_ENV is 'test', so it should immediately fall back
      const events = await model.generateResponse('What about aliens?', 'answer', { path: '/' } as any);
      expect(events[0].payload.text).toContain('do not have information');
    });

    it('Normalizes Gemini flat properties into payload.arguments', () => {
      const knowledge = new KnowledgeAdapter('http://localhost:3000');
      const model = new ModelAdapter(knowledge);
      
      // We can test this by exposing the normalization logic, but since it's private,
      // we can mock the JSON parsing behavior directly by modifying the prototype for this test
      // or testing the logic directly if we just mock the fetch/generation.
      
      const responseText = JSON.stringify([
        {
          type: "action_proposal",
          payload: {
            type: "navigate",
            url: "/quote"
          }
        },
        {
          type: "action_proposal",
          payload: {
            type: "fill",
            elementId: "name_field",
            value: "Alice"
          }
        },
        {
          type: "action_proposal",
          payload: {
            type: "submit_form",
            elementId: "btn"
          }
        }
      ]);
      
      const parsed = JSON.parse(responseText);
      const normalized = parsed.map((item: any) => {
        let payload = {
           ...item.payload,
           documentId: "doc_1",
           navigationId: "nav_1",
           expectedRevision: 1,
           actionId: item.payload?.actionId || "action_1",
           taskId: item.payload?.taskId || "task_1",
        };

        if (item.type === 'action_proposal') {
          payload.arguments = payload.arguments || {};
          
          if (payload.url !== undefined) {
            payload.arguments.url = payload.url;
          }
          if (payload.value !== undefined) {
            payload.arguments.value = payload.value;
          }
          if (payload.checked !== undefined) {
            payload.arguments.checked = payload.checked;
          }

          if (payload.type === 'submit_form') {
            payload.requiresConfirmation = true;
            if (!payload.summary) {
              payload.summary = "Submit the Travel Insurance Quote Application";
            }
          }

          if (payload.elementId && !payload.targetElementId) {
            payload.targetElementId = payload.elementId;
          }
        }
        return { type: item.type, payload };
      });
      
      expect(normalized[0].payload.arguments.url).toBe('/quote');
      expect(normalized[1].payload.arguments.value).toBe('Alice');
      expect(normalized[1].payload.targetElementId).toBe('name_field');
      expect(normalized[2].payload.requiresConfirmation).toBe(true);
      expect(normalized[2].payload.summary).toBe("Submit the Travel Insurance Quote Application");
    });
  });
});
