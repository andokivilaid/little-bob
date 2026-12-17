import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { AssistantCursor } from '../src/sdk/cursor';
import { collectSnapshot, resetNavigation } from '../src/sdk/collector';
import { processFiles, extractClipboardFiles, MAX_ATTACHMENT_SIZE_BYTES } from '../src/sdk/attachments';
import { VoiceController } from '../src/sdk/voice';
import { WidgetUI } from '../src/sdk/ui';
import { executeAction, setWidgetResizeHandler } from '../src/sdk/executor';

describe('Wave 2B SDK & Widget Features', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
    resetNavigation();
    sessionStorage.clear();
  });

  afterEach(() => {
    setWidgetResizeHandler(null);
    vi.restoreAllMocks();
  });

  describe('AssistantCursor.configure', () => {
    it('supports speed presets, custom durationMs, brandColor, showLabel, and data-agent-ignore', () => {
      window.matchMedia = vi.fn().mockImplementation(() => ({ matches: false }));
      const cursor = new AssistantCursor();
      const el = document.getElementById('agent-cursor')!;
      const hl = document.getElementById('agent-cursor-highlight')!;

      expect(el.getAttribute('data-agent-ignore')).toBe('true');
      expect(hl.getAttribute('data-agent-ignore')).toBe('true');

      cursor.configure({ speed: 'instant' });
      expect(cursor.getDurationMs()).toBe(0);

      cursor.configure({ speed: 'fast' });
      expect(cursor.getDurationMs()).toBe(320);

      cursor.configure({ speed: 'normal' });
      expect(cursor.getDurationMs()).toBe(750);

      cursor.configure({ speed: 'slow' });
      expect(cursor.getDurationMs()).toBe(1450);

      cursor.configure({ durationMs: 900, brandColor: '#10b981', showLabel: false });
      expect(cursor.getDurationMs()).toBe(900);

      const arrow = el.querySelector('.agent-cursor-arrow');
      expect(arrow?.getAttribute('fill')).toBe('#10b981');
      expect(hl.style.border).toContain('rgb(16, 185, 129)');

      cursor.show('Testing');
      const label = el.querySelector('#agent-cursor-label') as HTMLElement;
      expect(label.style.display).toBe('none');
    });
  });

  describe('Collector broadened elements & siteLinks', () => {
    it('collects roles, labels, sections, inputType, placeholder, and deduplicated same-origin siteLinks', () => {
      Object.defineProperty(window, 'location', {
        value: {
          href: 'https://example.com/quote',
          origin: 'https://example.com',
          pathname: '/quote',
        },
        writable: true,
      });

      document.body.innerHTML = `
        <section>
          <h2>Traveler Details</h2>
          <label for="emailField">Email Address</label>
          <input id="emailField" type="email" placeholder="you@example.com" />
          <div role="button" tabindex="0">Continue</div>
          <div contenteditable="true" aria-label="Trip notes">Hello</div>
        </section>
        <nav>
          <a href="/faq">FAQ</a>
          <a href="/faq">FAQ Duplicate</a>
          <a href="https://example.com/conditions">Conditions</a>
          <a href="https://external.org/other">External</a>
          <a href="#top">Top Anchor</a>
        </nav>
        <div id="website-agent-widget">
          <button>Inside Widget</button>
          <a href="/widget-link">Widget Link</a>
        </div>
      `;

      const snap = collectSnapshot();
      const emailEl = snap.elements.find(e => e.label === 'Email Address');
      expect(emailEl).toBeDefined();
      expect(emailEl?.inputType).toBe('email');
      expect(emailEl?.placeholder).toBe('you@example.com');
      expect(emailEl?.section).toBe('Traveler Details');

      const roleBtn = snap.elements.find(e => e.role === 'button' && e.label === 'Continue');
      expect(roleBtn).toBeDefined();

      const editable = snap.elements.find(e => e.label === 'Trip notes');
      expect(editable?.value).toBe('Hello');

      const widgetBtn = snap.elements.find(e => e.label === 'Inside Widget');
      expect(widgetBtn).toBeUndefined();

      expect(snap.siteLinks).toBeDefined();
      expect(snap.siteLinks?.map(l => l.path)).toEqual(['/faq', '/conditions']);
    });
  });

  describe('Attachments processing & clipboard extraction', () => {
    it('processes valid document files and strips data URL prefix', async () => {
      const file = new File(['Hello policy world'], 'notes.txt', { type: 'text/plain' });
      const results = await processFiles([file]);
      expect(results).toHaveLength(1);
      expect(results[0].kind).toBe('document');
      expect(results[0].name).toBe('notes.txt');
      expect(results[0].data).not.toContain('data:');
      expect(atob(results[0].data)).toBe('Hello policy world');
    });

    it('rejects files over 5MB and more than 5 files', async () => {
      const big = new File(['x'], 'big.txt', { type: 'text/plain' });
      Object.defineProperty(big, 'size', { value: MAX_ATTACHMENT_SIZE_BYTES + 1 });
      await expect(processFiles([big])).rejects.toThrow(/5MB/);

      const sixFiles = Array.from({ length: 6 }, (_, i) => new File(['a'], `f${i}.txt`, { type: 'text/plain' }));
      await expect(processFiles(sixFiles)).rejects.toThrow(/Maximum 5/);
    });

    it('extracts files from ClipboardEvent', () => {
      const f = new File(['img'], 'paste.png', { type: 'image/png' });
      const mockEvent = {
        clipboardData: {
          items: [{ kind: 'file', getAsFile: () => f }],
          files: [f],
        },
      } as unknown as ClipboardEvent;
      const extracted = extractClipboardFiles(mockEvent);
      expect(extracted).toHaveLength(1);
      expect(extracted[0].name).toBe('paste.png');
    });
  });

  describe('VoiceController (STT-only)', () => {
    it('supports SpeechRecognition STT callbacks when available', async () => {
      const instances: any[] = [];
      class MockSpeechRecognition {
        continuous = false;
        interimResults = false;
        lang = 'en-US';
        onstart: any;
        onresult: any;
        onerror: any;
        onend: any;
        constructor() {
          instances.push(this);
        }
        start() {
          this.onstart?.();
        }
        stop() {
          this.onend?.();
        }
      }
      (window as any).SpeechRecognition = MockSpeechRecognition;

      const vc = new VoiceController('');
      expect(vc.isSttSupported()).toBe(true);

      const onInterim = vi.fn();
      const onFinal = vi.fn();
      const onStateChange = vi.fn();

      await vc.startListening({ onInterim, onFinal, onStateChange });
      expect(onStateChange).toHaveBeenCalledWith(true);

      instances[0].onresult({
        resultIndex: 0,
        results: [{ isFinal: true, 0: { transcript: 'Coverage details' } }],
      });
      expect(onFinal).toHaveBeenCalledWith('Coverage details');

      vc.stopListening();
      expect(onStateChange).toHaveBeenCalledWith(false);
      delete (window as any).SpeechRecognition;
    });
  });

  describe('WidgetUI AI Elements, Bot SVG icons, Resize API, and zero TTS', () => {
    it('renders Bot SVG icons, resize button, and omits all TTS controls', () => {
      const onSend = vi.fn();
      const onMode = vi.fn();
      const ui = new WidgetUI(onSend, onMode, 'proj_1', 'http://localhost:3000');
      const root = document.getElementById('website-agent-widget')!.shadowRoot!;

      expect(root.getElementById('btn-attach')).not.toBeNull();
      expect(root.getElementById('btn-screenshot')).not.toBeNull();
      expect(root.getElementById('btn-mic')).not.toBeNull();
      expect(root.getElementById('btn-resize')).not.toBeNull();
      expect(root.querySelectorAll('.icon-bot').length).toBeGreaterThanOrEqual(3);

      // Zero TTS controls
      expect(root.getElementById('btn-autospeak')).toBeNull();
      expect(root.getElementById('cfg-autoSpeak')).toBeNull();
      expect(root.getElementById('cfg-voiceRate')).toBeNull();

      ui.addAttachment({
        id: 'att_1',
        name: 'shot.jpg',
        mimeType: 'image/jpeg',
        size: 100,
        data: 'abc',
        kind: 'screenshot',
      });
      expect(ui.getPendingAttachments()).toHaveLength(1);
      expect(root.getElementById('attachment-strip')?.classList.contains('has-items')).toBe(true);

      // Resize API & button toggle
      ui.setWidgetSize({ state: 'compact' });
      expect(ui.getWidgetSize()).toMatchObject({ state: 'compact', width: 340, height: 420 });

      (root.getElementById('btn-resize') as HTMLElement).click();
      expect(ui.getWidgetSize().state).toBe('expanded');
      expect(ui.getWidgetSize().width).toBeGreaterThan(420);

      (root.getElementById('btn-resize') as HTMLElement).click();
      expect(ui.getWidgetSize()).toMatchObject({ state: 'default', width: 420, height: 640 });

      ui.setAdminState(true);
      expect(root.getElementById('admin-badge')?.style.display).toBe('inline-flex');
      expect(root.getElementById('cfg-cursorSpeed')).not.toBeNull();
      expect(root.getElementById('cfg-cursorDurationMs')).not.toBeNull();
      expect(root.getElementById('cfg-voiceEnabled')).not.toBeNull();
      expect(root.getElementById('cfg-allowScreenshots')).not.toBeNull();
      expect(root.getElementById('cfg-customInstructions')).not.toBeNull();
      expect(root.getElementById('btn-upload-knowledge')).not.toBeNull();
    });
  });

  describe('Executor capture_screenshot & resize_widget', () => {
    it('executes capture_screenshot without crashing in jsdom', async () => {
      const res = await executeAction(
        {
          actionId: 'a1',
          taskId: 't1',
          documentId: 'doc1',
          navigationId: 'nav1',
          expectedRevision: 1,
          type: 'capture_screenshot',
          expectedOutcome: 'Screenshot captured',
          summary: 'Capture page screenshot',
        },
        async () => true
      );
      expect(res.status).toBe('success');
      expect(res.screenshot?.mimeType).toBe('image/jpeg');
      expect(res.screenshot?.data.length).toBeGreaterThan(10);
    });

    it('executes resize_widget via registered WidgetResizeHandler', async () => {
      const resizeSpy = vi.fn();
      setWidgetResizeHandler(resizeSpy);

      const res = await executeAction(
        {
          actionId: 'a2',
          taskId: 't2',
          documentId: 'doc1',
          navigationId: 'nav1',
          expectedRevision: 1,
          type: 'resize_widget',
          arguments: { state: 'compact' },
          expectedOutcome: 'Widget compacted',
          summary: 'Compact widget window',
        },
        async () => true
      );
      expect(res.status).toBe('success');
      expect(resizeSpy).toHaveBeenCalledWith({ state: 'compact' });
    });
  });
});
