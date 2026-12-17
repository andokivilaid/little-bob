import { ActionProposal, AssistantMode, AttachmentPayload, DEFAULT_STARTER_PROMPTS } from '../shared/contracts';
import { processFiles, extractClipboardFiles } from './attachments';
import { VoiceController } from './voice';

export function renderSafeMarkdown(text: string): string {
  if (!text) return '';
  let html = text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');

  html = html.replace(/^(#{2,3})\s+(.*)$/gm, '<strong style="display:block; margin-top:8px; font-size:1.1em; color:#0f172a;">$2</strong>');
  html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  html = html.replace(/`([^`]+)`/g, '<code style="background:rgba(15,23,42,0.06); padding:2px 6px; border-radius:6px; font-family:monospace; font-size:0.85em; color:#334155;">$1</code>');
  html = html.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (match, label, url) => {
    if (/^(https?:|\/)/i.test(url)) {
      return `<a href="${url}" target="_blank" rel="noopener noreferrer" style="color:#2563eb; text-decoration:none; font-weight:500;">${label}</a>`;
    }
    return match;
  });
  html = html.replace(/^\s*[*-]\s+(.*)$/gm, '<ul style="margin:6px 0 6px 18px;padding:0;list-style:disc;"><li style="margin-bottom:4px;">$1</li></ul>');
  html = html.replace(/<\/ul>\n*<ul[^>]*>/g, '');
  html = html.replace(/\n/g, '<br>');

  return html;
}

function escapeHtml(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function svgIcon(paths: string, size = 16, cls = ''): string {
  return `<svg class="${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
}

export const ICONS = {
  bot: svgIcon('<path d="M12 8V4H8"/><rect width="16" height="12" x="4" y="8" rx="2"/><path d="M2 14h2"/><path d="M20 14h2"/><path d="M15 13v2"/><path d="M9 13v2"/>', 16, 'icon-bot'),
  botLg: svgIcon('<path d="M12 8V4H8"/><rect width="16" height="12" x="4" y="8" rx="2"/><path d="M2 14h2"/><path d="M20 14h2"/><path d="M15 13v2"/><path d="M9 13v2"/>', 20, 'icon-bot'),
  maximize: svgIcon('<path d="M15 3h6v6"/><path d="M9 21H3v-6"/><path d="M21 3l-7 7"/><path d="M3 21l7-7"/>', 15),
  minimize: svgIcon('<path d="M4 14h6v6"/><path d="M20 10h-6V4"/><path d="M14 10l7-7"/><path d="M3 21l7-7"/>', 15),
  plus: svgIcon('<path d="M12 5v14"/><path d="M5 12h14"/>', 15),
  settings: svgIcon('<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>', 15),
  x: svgIcon('<path d="M18 6 6 18"/><path d="m6 6 12 12"/>', 16),
  paperclip: svgIcon('<path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48"/>', 15),
  camera: svgIcon('<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>', 15),
  mic: svgIcon('<path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" x2="12" y1="19" y2="22"/>', 15),
  micOff: svgIcon('<line x1="2" x2="22" y1="2" y2="22"/><path d="M18.89 13.23A7.12 7.12 0 0 0 19 12v-2"/><path d="M5 10v2a7 7 0 0 0 12 5"/><path d="M15 9.34V5a3 3 0 0 0-5.68-1.33"/><path d="M9 9v3a3 3 0 0 0 5.12 2.12"/><line x1="12" x2="12" y1="19" y2="22"/>', 15),
  arrowUp: svgIcon('<path d="m5 12 7-7 7 7"/><path d="M12 19V5"/>', 15),
  square: svgIcon('<rect width="12" height="12" x="6" y="6" rx="2"/>', 14),
  copy: svgIcon('<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>', 13),
  check: svgIcon('<path d="M20 6 9 17l-5-5"/>', 13),
  shieldCheck: svgIcon('<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>', 12),
  chevronDown: svgIcon('<path d="m6 9 6 6 6-6"/>', 15),
  wrench: svgIcon('<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>', 13),
  checkCircle: svgIcon('<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><path d="m9 11 3 3L22 4"/>', 13),
  alertCircle: svgIcon('<circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/>', 13),
  fileText: svgIcon('<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/>', 13),
  sparkles: svgIcon('<path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/>', 13),
  logOut: svgIcon('<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" x2="9" y1="12" y2="12"/>', 14),
};

export interface AdminAuthResponse {
  authenticated: boolean;
  error?: string;
  locked?: boolean;
  retryAfterSeconds?: number;
  remainingAttempts?: number;
}

export class WidgetUI {
  private shadowRoot: ShadowRoot;
  private container: HTMLElement;
  private onSendMessage: (msg: string, attachments?: AttachmentPayload[]) => void;
  private onModeChange: (mode: AssistantMode) => void;
  public mode: AssistantMode = 'auto';
  public onAdminSave: ((config: any) => Promise<boolean>) | null = null;
  public onCrawl: (() => Promise<{ count: number; sources: any[] }>) | null = null;
  public onScreenshotRequest: (() => Promise<AttachmentPayload | null>) | null = null;
  public onAdminAuth: ((action: 'login' | 'logout', password?: string) => Promise<boolean | AdminAuthResponse>) | null = null;
  public onPanelToggle: ((open: boolean) => void) | null = null;
  public stopGeneration: (() => void) | null = null;
  public latestConfig: any = {};
  public isAdmin: boolean = false;
  public voice: VoiceController;
  private pendingAttachments: AttachmentPayload[] = [];
  private streamingRawText = new Map<string, string>();
  private sizeState: 'compact' | 'default' | 'expanded' = 'default';
  private panelWidth = 420;
  private panelHeight = 640;
  private isPanelOpen = false;
  private lockoutTimer: any = null;
  private reopenTimer: any = null;

  constructor(
    onSendMessage: (msg: string, attachments?: AttachmentPayload[]) => void,
    onModeChange: (mode: AssistantMode) => void,
    public projectId: string = 'website_agent_site',
    public apiBase: string = ''
  ) {
    this.onSendMessage = onSendMessage;
    this.onModeChange = onModeChange;
    this.voice = new VoiceController(apiBase);

    this.container = document.createElement('div');
    this.container.id = 'website-agent-widget';
    this.container.setAttribute('data-agent-ignore', 'true');
    document.body.appendChild(this.container);
    this.shadowRoot = this.container.attachShadow({ mode: 'open' });
    this.render();
    this.restoreSavedSize();
  }

  private restoreSavedSize() {
    try {
      const saved = sessionStorage.getItem('agent_widget_size');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed.width === 'number' && typeof parsed.height === 'number') {
          this.setWidgetSize({ state: parsed.state || 'default', width: parsed.width, height: parsed.height });
        }
      }
    } catch {
      // Ignore storage errors
    }
  }

  public setWidgetSize(opts: {
    state?: 'open' | 'close' | 'closed' | 'reopen' | 'compact' | 'default' | 'expanded' | 'collapsed';
    width?: number;
    height?: number;
    reopenAfterMs?: number;
  }): void {
    clearTimeout(this.reopenTimer);
    this.reopenTimer = null;

    const state = opts?.state;
    if (state === 'close' || state === 'closed' || state === 'collapsed') {
      this.togglePanel(false);
      if (typeof opts.reopenAfterMs === 'number' && !Number.isNaN(opts.reopenAfterMs)) {
        const clamped = Math.max(300, Math.min(15000, Math.round(opts.reopenAfterMs)));
        this.reopenTimer = setTimeout(() => {
          this.togglePanel(true);
        }, clamped);
      }
      return;
    }
    if (state === 'open' || state === 'reopen') {
      this.togglePanel(true);
      return;
    }

    const vw = typeof window !== 'undefined' && window.innerWidth ? window.innerWidth : 1280;
    const vh = typeof window !== 'undefined' && window.innerHeight ? window.innerHeight : 800;

    let nextState: 'compact' | 'default' | 'expanded' = this.sizeState;
    let w = this.panelWidth;
    let h = this.panelHeight;

    if (state === 'compact') {
      nextState = 'compact';
      w = 340;
      h = 420;
    } else if (state === 'expanded') {
      nextState = 'expanded';
      w = Math.min(680, Math.max(340, vw - 32));
      h = Math.min(820, Math.max(420, Math.round(vh * 0.84)));
    } else if (state === 'default') {
      nextState = 'default';
      w = 420;
      h = 640;
    }

    if (typeof opts.width === 'number' && !Number.isNaN(opts.width)) {
      w = Math.max(300, Math.min(760, Math.round(opts.width)));
    }
    if (typeof opts.height === 'number' && !Number.isNaN(opts.height)) {
      h = Math.max(340, Math.min(860, Math.round(opts.height)));
    }

    this.sizeState = nextState;
    this.panelWidth = w;
    this.panelHeight = h;

    const panel = this.shadowRoot.getElementById('panel');
    if (panel) {
      panel.style.width = `${w}px`;
      panel.style.height = `${h}px`;
    }

    const resizeBtn = this.shadowRoot.getElementById('btn-resize');
    if (resizeBtn) {
      resizeBtn.innerHTML = nextState === 'expanded' ? ICONS.minimize : ICONS.maximize;
      resizeBtn.title = nextState === 'expanded' ? 'Restore widget size' : 'Expand widget';
      resizeBtn.setAttribute('aria-label', resizeBtn.title);
    }

    if (state === 'compact' || state === 'default' || state === 'expanded') {
      this.togglePanel(true);
    }

    try {
      sessionStorage.setItem(
        'agent_widget_size',
        JSON.stringify({ state: this.sizeState, width: this.panelWidth, height: this.panelHeight })
      );
    } catch {
      // Ignore
    }
  }

  public setCurrentPage(page: { path: string; hash?: string; title?: string }) {
    const pill = this.shadowRoot.getElementById('page-context-pill');
    if (!pill) return;
    const loc = `${page.path || '/'}${page.hash || ''}`;
    pill.textContent = `Viewing ${loc}`;
    pill.title = page.title ? `${page.title} (${loc})` : loc;
  }

  public showProactiveCallout(message: string, onOpen: () => void, onDismiss: () => void) {
    const callout = this.shadowRoot.getElementById('proactive-callout');
    const textEl = this.shadowRoot.getElementById('proactive-text');
    const dismissBtn = this.shadowRoot.getElementById('proactive-dismiss');
    if (!callout || !textEl) return;

    textEl.textContent = message;
    callout.classList.add('visible');

    callout.onclick = e => {
      if (dismissBtn && (e.target === dismissBtn || dismissBtn.contains(e.target as Node))) {
        return;
      }
      this.hideProactiveCallout();
      onOpen();
    };

    if (dismissBtn) {
      dismissBtn.onclick = e => {
        e.stopPropagation();
        this.hideProactiveCallout();
        onDismiss();
      };
    }
  }

  public hideProactiveCallout() {
    const callout = this.shadowRoot.getElementById('proactive-callout');
    callout?.classList.remove('visible');
  }

  public getWidgetSize(): { state: string; width: number; height: number; open: boolean } {
    return {
      state: this.sizeState,
      width: this.panelWidth,
      height: this.panelHeight,
      open: this.isPanelOpen,
    };
  }

  public applyConfig(cfg: any) {
    this.latestConfig = { ...this.latestConfig, ...cfg };
    const title = this.shadowRoot.querySelector('.header-title');
    if (title) title.textContent = this.latestConfig.widgetTitle || 'Little Bob';

    if (this.latestConfig.brandColor) {
      this.container.style.setProperty('--brand-color', this.latestConfig.brandColor);
      try {
        (this.shadowRoot.querySelector('style') as HTMLStyleElement)?.sheet?.insertRule(
          `:host { --brand-color: ${this.latestConfig.brandColor}; }`,
          0
        );
      } catch {
        // Ignore in jsdom
      }
    }

    const welcomeMsg = this.shadowRoot.getElementById('welcome-msg');
    if (welcomeMsg && this.shadowRoot.querySelectorAll('.msg').length === 1) {
      const body = welcomeMsg.querySelector('.msg-body');
      if (body) body.textContent = this.latestConfig.welcomeMessage || 'How can I help you today?';
      else welcomeMsg.textContent = this.latestConfig.welcomeMessage || 'How can I help you today?';
    }

    const micBtn = this.shadowRoot.getElementById('btn-mic');
    if (micBtn) {
      micBtn.style.display = this.latestConfig.voiceEnabled === false ? 'none' : 'inline-flex';
    }
    const shotBtn = this.shadowRoot.getElementById('btn-screenshot');
    if (shotBtn) {
      shotBtn.style.display = this.latestConfig.allowScreenshots === false ? 'none' : 'inline-flex';
    }

    if (Array.isArray(this.latestConfig.starterPrompts) && this.latestConfig.starterPrompts.length > 0) {
      this.renderStarterChips(this.latestConfig.starterPrompts);
    }
  }

  private renderStarterChips(prompts: string[]) {
    const chipsContainer = this.shadowRoot.getElementById('starter-chips');
    if (!chipsContainer) return;
    chipsContainer.innerHTML = prompts
      .map(p => `<button class="starter-chip" type="button">${ICONS.sparkles}<span>${escapeHtml(p)}</span></button>`)
      .join('');
    chipsContainer.querySelectorAll('.starter-chip').forEach(chip => {
      chip.addEventListener('click', () => {
        const text = chip.textContent || '';
        chipsContainer.style.display = 'none';
        this.onSendMessage(text.trim());
      });
    });
  }

  public setAdminState(isAdmin: boolean) {
    this.isAdmin = isAdmin;
    const badge = this.shadowRoot.getElementById('admin-badge');
    if (badge) {
      badge.style.display = isAdmin ? 'inline-flex' : 'none';
    }
    const loginView = this.shadowRoot.getElementById('admin-login');
    const settingsView = this.shadowRoot.getElementById('admin-settings');
    const pinInput = this.shadowRoot.getElementById('admin-pin') as HTMLInputElement | null;
    if (isAdmin) {
      sessionStorage.setItem('admin_unlocked', '1');
      if (loginView) loginView.style.display = 'none';
      if (settingsView) settingsView.style.display = 'flex';
      if (pinInput) pinInput.disabled = true;
      this.populateAdmin();
    } else {
      sessionStorage.removeItem('admin_unlocked');
      if (loginView) loginView.style.display = 'flex';
      if (settingsView) settingsView.style.display = 'none';
      if (pinInput) {
        pinInput.disabled = false;
        pinInput.value = '';
      }
      const tabs = this.shadowRoot.getElementById('tabs');
      tabs?.classList.remove('visible');
      const tabBtns = this.shadowRoot.querySelectorAll('.tab-btn');
      tabBtns.forEach(b => b.classList.remove('active'));
      if (tabBtns[0]) tabBtns[0].classList.add('active');
      this.shadowRoot.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
      this.shadowRoot.getElementById('chat-tab')?.classList.add('active');
    }

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('website-agent:admin-change', { detail: { isAdmin } }));
    }
  }

  private render() {
    this.shadowRoot.innerHTML = `
      <style>
        :host {
          --brand-color: #1d4ed8;
          --surface: #ffffff;
          --surface-muted: #fafafa;
          --surface-subtle: #f4f4f5;
          --border: #e4e4e7;
          --text-primary: #09090b;
          --text-secondary: #71717a;
        }
        * { box-sizing: border-box; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif; }

        #bubble {
          position: fixed; bottom: 20px; right: 20px;
          width: 48px; height: 48px; border-radius: 9999px;
          background: var(--text-primary); color: #ffffff;
          display: inline-flex; align-items: center; justify-content: center;
          cursor: pointer; border: 1px solid rgba(255,255,255,0.12);
          box-shadow: 0 8px 24px rgba(9, 9, 11, 0.22), 0 2px 6px rgba(9, 9, 11, 0.1);
          z-index: 999999; transition: transform 180ms ease, background 180ms ease;
        }
        #bubble:hover { transform: scale(1.05); background: var(--brand-color, #1d4ed8); }

        #panel {
          display: none; position: fixed; bottom: 80px; right: 20px;
          width: 420px; max-width: calc(100vw - 24px); height: 640px; max-height: calc(100vh - 104px);
          background: var(--surface); border-radius: 16px;
          border: 1px solid var(--border);
          box-shadow: 0 20px 50px rgba(9, 9, 11, 0.16), 0 4px 12px rgba(9, 9, 11, 0.06);
          z-index: 999999; flex-direction: column; overflow: hidden;
          transition: width 220ms cubic-bezier(0.22, 1, 0.36, 1), height 220ms cubic-bezier(0.22, 1, 0.36, 1);
        }
        #panel.open { display: flex; }

        @media (max-width: 640px) {
          #panel {
            bottom: 0; right: 0; left: 0;
            width: 100vw !important; max-width: 100vw;
            height: 88vh !important; max-height: 88vh;
            border-radius: 16px 16px 0 0;
          }
          #bubble { bottom: 16px; right: 16px; }
        }

        .header {
          padding: 12px 14px; background: var(--surface); border-bottom: 1px solid var(--border);
          display: flex; justify-content: space-between; align-items: center; flex-shrink: 0;
        }
        .header-left { display: flex; align-items: center; gap: 9px; min-width: 0; }
        .header-title-wrap { display: flex; flex-direction: column; min-width: 0; }
        .header-title-row { display: flex; align-items: center; gap: 6px; }
        .page-context-pill {
          font-size: 11px; color: var(--text-secondary); white-space: nowrap;
          overflow: hidden; text-overflow: ellipsis; max-width: 190px; line-height: 1.2;
        }
        .proactive-callout {
          display: none; position: fixed; bottom: 80px; right: 20px; z-index: 999998;
          width: 280px; max-width: calc(100vw - 40px);
          background: var(--surface); border: 1px solid var(--border); border-radius: 14px;
          padding: 12px; box-shadow: 0 12px 32px rgba(9, 9, 11, 0.14);
          cursor: pointer; flex-direction: column; gap: 6px;
        }
        .proactive-callout.visible { display: flex; }
        .proactive-header { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
        .proactive-brand { display: inline-flex; align-items: center; gap: 6px; font-size: 12px; font-weight: 600; color: var(--text-primary); }
        .proactive-dismiss {
          background: transparent; border: none; color: var(--text-secondary); cursor: pointer;
          width: 22px; height: 22px; border-radius: 6px; display: inline-flex; align-items: center; justify-content: center;
        }
        .proactive-dismiss:hover { background: var(--surface-subtle); color: var(--text-primary); }
        .proactive-text { font-size: 12.5px; line-height: 1.45; color: var(--text-primary); }
        .bot-avatar {
          width: 28px; height: 28px; border-radius: 8px;
          background: var(--surface-subtle); border: 1px solid var(--border);
          color: var(--text-primary); display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0;
        }
        .header-title { font-weight: 600; font-size: 14px; letter-spacing: -0.01em; color: var(--text-primary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .admin-badge {
          display: none; align-items: center; gap: 4px;
          background: var(--surface-subtle); color: var(--text-primary); border: 1px solid var(--border);
          border-radius: 9999px; padding: 2px 8px; font-size: 11px; font-weight: 500; cursor: pointer;
        }
        .admin-badge:hover { background: #e4e4e7; }

        .header-right { display: flex; align-items: center; gap: 2px; }
        .btn-icon {
          background: transparent; border: none; cursor: pointer; color: var(--text-secondary);
          display: inline-flex; align-items: center; justify-content: center;
          width: 28px; height: 28px; border-radius: 8px; transition: background 150ms, color 150ms;
        }
        .btn-icon:hover { background: var(--surface-subtle); color: var(--text-primary); }

        .tabs { display: none; border-bottom: 1px solid var(--border); background: var(--surface-muted); flex-shrink: 0; padding: 0 12px; gap: 8px; }
        .tabs.visible { display: flex; }
        .tab-btn {
          padding: 9px 10px; border: none; background: none; cursor: pointer;
          font-weight: 500; font-size: 12.5px; color: var(--text-secondary); border-bottom: 2px solid transparent;
        }
        .tab-btn.active { color: var(--text-primary); border-bottom-color: var(--text-primary); }

        .tab-content { display: none; flex: 1; overflow: hidden; flex-direction: column; min-height: 0; }
        .tab-content.active { display: flex; }

        .messages-container { flex: 1; min-height: 0; display: flex; flex-direction: column; position: relative; background: var(--surface); }
        .messages { flex: 1; min-height: 0; padding: 16px; display: flex; flex-direction: column; gap: 14px; overflow-y: auto; scroll-behavior: smooth; }

        .btn-scroll-bottom {
          position: absolute; bottom: 12px; right: 14px; z-index: 15;
          width: 30px; height: 30px; border-radius: 9999px;
          background: var(--surface); border: 1px solid var(--border); color: var(--text-primary);
          box-shadow: 0 4px 12px rgba(9, 9, 11, 0.1); cursor: pointer;
          display: none; align-items: center; justify-content: center;
        }
        .btn-scroll-bottom.visible { display: inline-flex; }

        .drop-overlay {
          display: none; position: absolute; inset: 8px; border-radius: 12px;
          background: rgba(255,255,255,0.94); border: 1.5px dashed var(--brand-color, #1d4ed8);
          align-items: center; justify-content: center; flex-direction: column; gap: 6px;
          z-index: 20; color: var(--text-primary); font-weight: 500; font-size: 13px; pointer-events: none;
        }
        .drop-overlay.visible { display: flex; }

        .msg { font-size: 13.5px; line-height: 1.55; word-wrap: break-word; color: var(--text-primary); }
        .msg.user {
          align-self: flex-end; background: var(--text-primary); color: #ffffff;
          padding: 9px 13px; border-radius: 14px; border-bottom-right-radius: 4px; max-width: 84%;
        }
        .msg.agent {
          align-self: flex-start; max-width: 96%;
          display: flex; flex-direction: column; gap: 6px;
        }
        .msg-agent-row { display: flex; align-items: flex-start; gap: 8px; }
        .msg-agent-avatar {
          width: 24px; height: 24px; border-radius: 7px; flex-shrink: 0; margin-top: 1px;
          background: var(--surface-subtle); border: 1px solid var(--border); color: var(--text-primary);
          display: inline-flex; align-items: center; justify-content: center;
        }
        .msg-agent-content { min-width: 0; flex: 1; }
        .msg.system { align-self: center; font-size: 11.5px; color: var(--text-secondary); margin: 2px 0; }

        .msg-attachments { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 6px; }
        .msg-thumb { width: 96px; height: 72px; object-fit: cover; border-radius: 8px; border: 1px solid var(--border); }
        .msg-file-chip {
          display: inline-flex; align-items: center; gap: 5px; font-size: 12px;
          background: var(--surface); border: 1px solid var(--border); border-radius: 8px; padding: 4px 8px; color: var(--text-primary);
        }

        .msg-actions { display: flex; align-items: center; gap: 4px; margin-top: 4px; }
        .msg-act-btn {
          background: transparent; border: 1px solid transparent; border-radius: 6px;
          padding: 3px 7px; font-size: 11.5px; color: var(--text-secondary); cursor: pointer;
          display: inline-flex; align-items: center; gap: 4px; transition: all 150ms;
        }
        .msg-act-btn:hover { background: var(--surface-subtle); border-color: var(--border); color: var(--text-primary); }

        .sources-disclosure { margin-top: 8px; }
        .sources-disclosure summary {
          display: inline-flex; align-items: center; gap: 5px; list-style: none; cursor: pointer;
          font-size: 11.5px; font-weight: 500; color: var(--text-secondary);
          background: var(--surface-muted); border: 1px solid var(--border); border-radius: 9999px; padding: 3px 10px;
        }
        .sources-disclosure summary::-webkit-details-marker { display: none; }
        .sources-disclosure summary:hover { color: var(--text-primary); background: var(--surface-subtle); }
        .citation-chips { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; }
        .citation-chip {
          display: inline-flex; align-items: center; gap: 5px;
          background: var(--surface-muted); border: 1px solid var(--border); border-radius: 8px;
          padding: 4px 9px; font-size: 11.5px; color: var(--text-primary); text-decoration: none;
        }
        .citation-chip:hover { background: var(--surface-subtle); border-color: #d4d4d8; }

        .composer-wrap {
          background: var(--surface); border-top: 1px solid var(--border);
          padding: 10px 12px 12px; display: flex; flex-direction: column; gap: 8px; flex-shrink: 0;
        }
        .prompt-box {
          border: 1px solid var(--border); border-radius: 14px; background: var(--surface-muted);
          padding: 8px 10px; display: flex; flex-direction: column; gap: 6px; transition: border-color 150ms, background 150ms;
        }
        .prompt-box:focus-within { border-color: var(--brand-color, #1d4ed8); background: var(--surface); }
        .attachment-strip { display: none; flex-wrap: wrap; gap: 6px; }
        .attachment-strip.has-items { display: flex; }
        .att-chip {
          display: inline-flex; align-items: center; gap: 6px; background: var(--surface);
          border: 1px solid var(--border); border-radius: 8px; padding: 3px 7px; font-size: 11.5px; color: var(--text-primary); max-width: 170px;
        }
        .att-chip img { width: 22px; height: 22px; object-fit: cover; border-radius: 4px; }
        .att-chip span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .att-remove { background: none; border: none; color: var(--text-secondary); cursor: pointer; display: inline-flex; padding: 0; }

        .voice-status { display: none; font-size: 11.5px; color: #dc2626; font-weight: 500; align-items: center; gap: 6px; }
        .voice-status.visible { display: flex; }

        .prompt-box textarea {
          width: 100%; border: none; background: transparent; padding: 2px;
          font-size: 13.5px; resize: none; outline: none; color: var(--text-primary);
          min-height: 24px; max-height: 112px; line-height: 20px; overflow-y: auto;
        }
        .composer-toolbar { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
        .toolbar-left { display: flex; align-items: center; gap: 2px; }
        .toolbar-right { display: flex; align-items: center; gap: 6px; }

        .composer-tool {
          background: transparent; border: none; color: var(--text-secondary);
          width: 28px; height: 28px; border-radius: 7px; cursor: pointer;
          display: inline-flex; align-items: center; justify-content: center; transition: background 150ms, color 150ms;
        }
        .composer-tool:hover { background: var(--surface-subtle); color: var(--text-primary); }
        .composer-tool.recording { background: #fee2e2; color: #dc2626; animation: pulse 1.2s infinite; }

        .btn-send {
          background: var(--brand-color, #1d4ed8); color: #ffffff; border: none;
          width: 28px; height: 28px; border-radius: 8px; cursor: pointer;
          display: inline-flex; align-items: center; justify-content: center;
        }
        .btn-stop {
          background: var(--text-primary); color: #ffffff; border: none;
          width: 28px; height: 28px; border-radius: 8px; cursor: pointer;
          display: none; align-items: center; justify-content: center;
        }

        .starter-chips { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 4px; }
        .starter-chip {
          display: inline-flex; align-items: center; gap: 6px;
          background: var(--surface); border: 1px solid var(--border); padding: 7px 11px; border-radius: 9999px;
          font-size: 12px; color: var(--text-primary); cursor: pointer; transition: border-color 150ms, background 150ms;
        }
        .starter-chip:hover { border-color: var(--brand-color, #1d4ed8); background: var(--surface-muted); }

        .thinking-pill {
          display: inline-flex; align-items: center; gap: 8px; align-self: flex-start;
          background: var(--surface-muted); border: 1px solid var(--border); border-radius: 9999px;
          padding: 5px 11px; font-size: 12px; color: var(--text-secondary);
        }
        .shimmer-dot { width: 7px; height: 7px; border-radius: 50%; background: var(--brand-color, #1d4ed8); animation: pulse 1.4s infinite ease-in-out; }
        @keyframes pulse { 0% { opacity: 0.4; transform: scale(0.85); } 50% { opacity: 1; transform: scale(1.15); } 100% { opacity: 0.4; transform: scale(0.85); } }

        .action-card {
          background: var(--surface-muted); border: 1px solid var(--border); border-radius: 10px;
          padding: 8px 11px; display: flex; align-items: center; justify-content: space-between; gap: 10px;
        }
        .action-left { display: flex; align-items: center; gap: 8px; min-width: 0; }
        .action-icon { display: inline-flex; align-items: center; justify-content: center; width: 20px; height: 20px; border-radius: 6px; flex-shrink: 0; }
        .action-icon.pending { background: #e0f2fe; color: #0284c7; }
        .action-icon.success { background: #dcfce7; color: #16a34a; }
        .action-icon.failed { background: #fee2e2; color: #dc2626; }
        .action-text { font-size: 12.5px; color: var(--text-primary); font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .action-status { font-size: 11px; font-weight: 500; color: var(--text-secondary); flex-shrink: 0; }

        .confirm-card {
          background: var(--surface); border: 1px solid var(--border); border-radius: 12px; overflow: hidden;
          box-shadow: 0 2px 8px rgba(9, 9, 11, 0.05);
        }
        .confirm-content { padding: 12px; }
        .confirm-title { font-weight: 600; font-size: 13px; color: var(--text-primary); margin-bottom: 4px; }
        .confirm-summary { font-size: 12.5px; color: var(--text-secondary); margin-bottom: 10px; line-height: 1.45; }
        .confirm-actions { display: flex; gap: 8px; }
        .btn-confirm { flex: 1; background: var(--text-primary); color: #ffffff; border: none; padding: 7px 10px; border-radius: 8px; font-weight: 500; font-size: 12.5px; cursor: pointer; }
        .btn-cancel { flex: 1; background: var(--surface-subtle); color: var(--text-primary); border: 1px solid var(--border); padding: 7px 10px; border-radius: 8px; font-weight: 500; font-size: 12.5px; cursor: pointer; }

        .admin-content { padding: 14px; overflow-y: auto; flex: 1; background: var(--surface-muted); flex-direction: column; gap: 10px; }
        .admin-group { background: var(--surface); padding: 12px; border-radius: 12px; border: 1px solid var(--border); margin-bottom: 10px; }
        .admin-group h3 { margin: 0 0 10px 0; font-size: 12.5px; font-weight: 600; color: var(--text-primary); }
        .admin-field { margin-bottom: 9px; }
        .admin-field label { display: block; font-size: 12px; font-weight: 500; color: var(--text-secondary); margin-bottom: 4px; }
        .admin-field input[type="text"],
        .admin-field input[type="password"],
        .admin-field input[type="number"],
        .admin-field select,
        .admin-field textarea {
          width: 100%; padding: 6px 9px; border: 1px solid var(--border); border-radius: 7px; font-size: 12.5px; color: var(--text-primary); background: var(--surface);
        }
        .admin-field input[type="range"] { width: 100%; }
        .admin-field input[type="color"] { padding: 2px; border: 1px solid var(--border); border-radius: 6px; height: 30px; width: 56px; }
        .admin-field.checkbox { display: flex; align-items: center; gap: 8px; }
        .admin-field.checkbox label { margin: 0; color: var(--text-primary); }
        .btn-secondary {
          background: var(--surface); color: var(--text-primary); border: 1px solid var(--border);
          padding: 6px 11px; border-radius: 7px; cursor: pointer; font-weight: 500; font-size: 12px;
          display: inline-flex; align-items: center; gap: 5px;
        }
        .btn-secondary:hover { background: var(--surface-subtle); }
        .btn-save {
          background: var(--text-primary); color: #ffffff; border: none;
          padding: 9px 14px; border-radius: 8px; font-weight: 500; font-size: 13px; cursor: pointer; width: 100%;
        }
        .source-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 6px 0; border-bottom: 1px solid var(--surface-subtle); font-size: 12px; }
        .source-del { background: none; border: none; color: #dc2626; cursor: pointer; font-size: 11.5px; font-weight: 500; }
      </style>

      <div id="proactive-callout" class="proactive-callout" role="status" aria-live="polite">
        <div class="proactive-header">
          <div class="proactive-brand">${ICONS.bot}<span>Little Bob</span></div>
          <button type="button" id="proactive-dismiss" class="proactive-dismiss" aria-label="Dismiss greeting">${ICONS.x}</button>
        </div>
        <div id="proactive-text" class="proactive-text"></div>
      </div>

      <button id="bubble" type="button" aria-label="Open Assistant">
        ${ICONS.botLg}
      </button>

      <div id="panel" role="dialog" aria-label="Little Bob Assistant">
        <div class="header">
          <div class="header-left">
            <div class="bot-avatar">${ICONS.bot}</div>
            <div class="header-title-wrap">
              <div class="header-title-row">
                <div class="header-title" id="widget-title">Little Bob</div>
                <button type="button" class="admin-badge" id="admin-badge" title="Admin unlocked, click to lock" aria-label="Admin unlocked, click to lock">
                  ${ICONS.shieldCheck}
                  <span>Admin</span>
                </button>
              </div>
              <div class="page-context-pill" id="page-context-pill">Viewing /</div>
            </div>
          </div>
          <div class="header-right">
            <button type="button" class="btn-icon" id="btn-resize" title="Expand widget" aria-label="Expand widget">${ICONS.maximize}</button>
            <button type="button" class="btn-icon" id="btn-new" title="New conversation" aria-label="Start new session">${ICONS.plus}</button>
            <button type="button" class="btn-icon" id="admin-toggle-btn" title="Settings" aria-label="Open Settings">${ICONS.settings}</button>
            <button type="button" class="btn-icon" id="btn-close" title="Close" aria-label="Close Assistant">${ICONS.x}</button>
          </div>
        </div>

        <div class="tabs" id="tabs">
          <button type="button" class="tab-btn active" data-target="chat-tab">Chat</button>
          <button type="button" class="tab-btn" data-target="admin-tab">Settings</button>
        </div>

        <div class="tab-content active" id="chat-tab">
          <div class="messages-container" id="messages-container">
            <div class="drop-overlay" id="drop-overlay">Drop files or images to attach</div>
            <div class="messages" id="messages">
              <div class="msg agent" id="welcome-msg">
                <div class="msg-agent-row">
                  <div class="msg-agent-avatar">${ICONS.bot}</div>
                  <div class="msg-agent-content"><div class="msg-body">How can I help you today?</div></div>
                </div>
              </div>
              <div class="starter-chips" id="starter-chips">
                ${DEFAULT_STARTER_PROMPTS.map(p => `<button type="button" class="starter-chip">${ICONS.sparkles}<span>${escapeHtml(p)}</span></button>`).join('')}
              </div>
            </div>
            <button type="button" class="btn-scroll-bottom" id="btn-scroll-bottom" aria-label="Scroll to bottom">${ICONS.chevronDown}</button>
          </div>
          <div class="composer-wrap">
            <div class="voice-status" id="voice-status"></div>
            <div class="prompt-box">
              <div class="attachment-strip" id="attachment-strip"></div>
              <textarea id="composer-input" placeholder="Ask Little Bob anything…" aria-label="Message input" autocomplete="off" data-1p-ignore data-lpignore="true" rows="1"></textarea>
              <div class="composer-toolbar">
                <div class="toolbar-left">
                  <input type="file" id="file-input" multiple accept="image/*,.pdf,.txt,.md,.csv,.json,.html" style="display:none;" aria-label="Attach files" />
                  <button type="button" class="composer-tool" id="btn-attach" title="Attach file or image" aria-label="Attach file">${ICONS.paperclip}</button>
                  <button type="button" class="composer-tool" id="btn-screenshot" title="Capture page screenshot" aria-label="Capture page screenshot">${ICONS.camera}</button>
                  <button type="button" class="composer-tool" id="btn-mic" title="Voice input" aria-label="Voice input">${ICONS.mic}</button>
                </div>
                <div class="toolbar-right">
                  <button type="button" class="btn-send" id="btn-send" aria-label="Send message">${ICONS.arrowUp}</button>
                  <button type="button" class="btn-stop" id="btn-stop" aria-label="Stop generation">${ICONS.square}</button>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div class="tab-content" id="admin-tab">
          <div id="admin-login" style="padding:20px; display:flex; flex-direction:column; gap:12px;">
            <h3 style="margin:0; font-size:15px; color:#09090b;">Admin Access</h3>
            <p style="margin:0; font-size:12.5px; color:#71717a;">Enter the admin password or sign in via chat ("my password is ...").</p>
            <input type="password" id="admin-pin" autocomplete="one-time-code" data-1p-ignore data-lpignore="true" placeholder="Enter password (default: admin)" aria-label="Admin password" style="padding:8px 11px; border:1px solid #e4e4e7; border-radius:8px; font-size:13.5px;" />
            <button type="button" id="admin-login-btn" style="background:#09090b; color:white; border:none; padding:8px 14px; border-radius:8px; cursor:pointer; font-weight:500; font-size:13px;">Unlock</button>
            <div id="admin-pin-error" role="alert" style="color:#dc2626; font-size:12.5px; display:none;">Incorrect password. Please try again.</div>
          </div>
          <div class="admin-content" id="admin-settings" style="display:none;">
            <div class="admin-group">
              <h3>Status</h3>
              <div class="admin-field"><label>AI Engine</label><input type="text" id="cfg-modelName" value="Active" disabled style="background:#f4f4f5; color:#71717a;"></div>
              <div class="admin-field"><label>Site Index</label><input type="text" id="cfg-siteIndex" value="Ready" disabled style="background:#f4f4f5; color:#71717a;"></div>
              <div class="admin-field"><label>Current Origin</label><input type="text" id="cfg-origin" disabled style="background:#f4f4f5; color:#71717a;"></div>
            </div>
            <div class="admin-group">
              <h3>Appearance</h3>
              <div class="admin-field"><label>Widget Title</label><input type="text" id="cfg-widgetTitle"></div>
              <div class="admin-field"><label>Welcome Message</label><input type="text" id="cfg-welcomeMessage"></div>
              <div class="admin-field"><label>Brand Color</label><input type="color" id="cfg-brandColor"></div>
            </div>
            <div class="admin-group">
              <h3>Cursor & Behavior</h3>
              <div class="admin-field checkbox"><input type="checkbox" id="cfg-animatedCursor"><label for="cfg-animatedCursor">Animated Cursor</label></div>
              <div class="admin-field">
                <label for="cfg-cursorSpeed">Cursor Speed</label>
                <select id="cfg-cursorSpeed">
                  <option value="instant">Instant (0ms)</option>
                  <option value="fast">Fast (320ms)</option>
                  <option value="normal">Normal (750ms)</option>
                  <option value="slow">Slow (1450ms)</option>
                </select>
              </div>
              <div class="admin-field">
                <label for="cfg-cursorDurationMs">Custom Speed (<span id="cfg-cursorDurationMs-val">750</span>ms)</label>
                <input type="range" id="cfg-cursorDurationMs" min="0" max="3000" step="50" value="750">
              </div>
              <div class="admin-field checkbox"><input type="checkbox" id="cfg-showCursorLabel"><label for="cfg-showCursorLabel">Show Cursor Label</label></div>
              <div class="admin-field checkbox"><input type="checkbox" id="cfg-requireConfirmation"><label for="cfg-requireConfirmation">Require Confirmation</label></div>
              <div class="admin-field checkbox"><input type="checkbox" id="cfg-pauseOnClose"><label for="cfg-pauseOnClose">Pause on Close</label></div>
            </div>
            <div class="admin-group">
              <h3>Voice & Vision</h3>
              <div class="admin-field checkbox"><input type="checkbox" id="cfg-voiceEnabled"><label for="cfg-voiceEnabled">Microphone Voice Input</label></div>
              <div class="admin-field checkbox"><input type="checkbox" id="cfg-allowScreenshots"><label for="cfg-allowScreenshots">Allow Page Screenshots</label></div>
            </div>
            <div class="admin-group">
              <h3>Proactive Greeting</h3>
              <div class="admin-field checkbox"><input type="checkbox" id="cfg-proactiveEnabled"><label for="cfg-proactiveEnabled">Enable Proactive Greeting</label></div>
              <div class="admin-field"><label for="cfg-proactiveDelaySeconds">Delay (seconds, 1–120)</label><input type="number" id="cfg-proactiveDelaySeconds" min="1" max="120" value="5"></div>
              <div class="admin-field">
                <label for="cfg-proactiveMode">Display Mode</label>
                <select id="cfg-proactiveMode">
                  <option value="teaser">Pop-up bubble</option>
                  <option value="open">Open chat panel</option>
                </select>
              </div>
              <div class="admin-field"><label for="cfg-proactiveMessage">Greeting Message</label><input type="text" id="cfg-proactiveMessage" placeholder="Supports {page} and {title}"></div>
              <div class="admin-field checkbox"><input type="checkbox" id="cfg-proactiveOncePerSession"><label for="cfg-proactiveOncePerSession">Show once per session</label></div>
            </div>
            <div class="admin-group">
              <h3>AI Instructions</h3>
              <div class="admin-field">
                <label for="cfg-customInstructions">Custom Instructions</label>
                <textarea id="cfg-customInstructions" rows="3" placeholder="e.g. Keep answers concise and friendly."></textarea>
              </div>
            </div>
            <div class="admin-group">
              <h3>Knowledge Base</h3>
              <div style="display:flex; flex-wrap:wrap; gap:8px; align-items:center;">
                <button type="button" id="btn-crawl" class="btn-secondary">Index website</button>
                <input type="file" id="admin-file-input" accept=".pdf,.txt,.md,.csv,.json,.html" style="display:none;" />
                <button type="button" id="btn-upload-knowledge" class="btn-secondary">Upload Knowledge File</button>
              </div>
              <div id="admin-crawl-status" style="margin-top:8px; font-size:12px; color:#16a34a;"></div>
              <div id="admin-sources-list" style="margin-top:8px;"></div>
            </div>
            <div class="admin-group">
              <h3>Privacy Rules</h3>
              <div class="admin-field"><label>Exclude Selectors (comma separated)</label><input type="text" id="cfg-excludeSelectors"></div>
              <div class="admin-field"><label>Redact Value Selectors (comma separated)</label><input type="text" id="cfg-redactSelectors"></div>
            </div>
            <div class="admin-group">
              <h3>Embed Snippet</h3>
              <button type="button" id="btn-copy-snippet" class="btn-secondary">Copy Script Tag</button>
            </div>
            <div style="display:flex; flex-direction:column; gap:8px; margin-top:4px;">
              <button type="button" class="btn-save" id="btn-save-admin">Save Settings</button>
              <button type="button" class="btn-secondary" id="btn-admin-logout" style="justify-content:center; color:#dc2626;">${ICONS.logOut}<span>Lock / Log out</span></button>
              <span id="admin-save-status" style="display:none; font-size:12.5px; font-weight:500; text-align:center;"></span>
            </div>
          </div>
        </div>
      </div>
    `;

    this.setupEvents();
  }

  public addAttachment(att: AttachmentPayload) {
    if (this.pendingAttachments.length >= 5) return;
    this.pendingAttachments.push(att);
    this.renderAttachmentStrip();
  }

  public getPendingAttachments(): AttachmentPayload[] {
    return [...this.pendingAttachments];
  }

  public clearPendingAttachments() {
    this.pendingAttachments = [];
    this.renderAttachmentStrip();
  }

  private renderAttachmentStrip() {
    const strip = this.shadowRoot.getElementById('attachment-strip');
    if (!strip) return;
    strip.innerHTML = '';
    if (this.pendingAttachments.length === 0) {
      strip.classList.remove('has-items');
      return;
    }
    strip.classList.add('has-items');
    for (const att of this.pendingAttachments) {
      const chip = document.createElement('div');
      chip.className = 'att-chip';
      const preview =
        att.kind === 'image' || att.kind === 'screenshot'
          ? `<img src="data:${escapeHtml(att.mimeType)};base64,${att.data}" alt="${escapeHtml(att.name)}" />`
          : ICONS.fileText;
      chip.innerHTML = `${preview}<span>${escapeHtml(att.name)}</span><button type="button" class="att-remove" aria-label="Remove attachment">${ICONS.x}</button>`;
      chip.querySelector('.att-remove')?.addEventListener('click', () => {
        this.pendingAttachments = this.pendingAttachments.filter(a => a.id !== att.id);
        this.renderAttachmentStrip();
      });
      strip.appendChild(chip);
    }
  }

  private async handleIncomingFiles(files: FileList | File[]) {
    try {
      const processed = await processFiles(files);
      for (const att of processed) {
        this.addAttachment(att);
      }
    } catch (err: any) {
      this.appendMessage('System', err?.message || 'Unable to attach file.', 'system');
    }
  }

  private showLockoutCountdown(pinError: HTMLElement | null, retryAfterSeconds: number) {
    if (!pinError) return;
    clearInterval(this.lockoutTimer);
    let remaining = Math.max(1, retryAfterSeconds);
    const update = () => {
      pinError.style.display = 'block';
      pinError.textContent = `Too many failed attempts. Locked for ${remaining}s.`;
    };
    update();
    this.lockoutTimer = setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        clearInterval(this.lockoutTimer);
        pinError.style.display = 'none';
      } else {
        update();
      }
    }, 1000);
  }

  private setupEvents() {
    const bubble = this.shadowRoot.getElementById('bubble');
    const btnClose = this.shadowRoot.getElementById('btn-close');
    const btnNew = this.shadowRoot.getElementById('btn-new');
    const btnResize = this.shadowRoot.getElementById('btn-resize');
    const btnAdmin = this.shadowRoot.getElementById('admin-toggle-btn');
    const adminBadge = this.shadowRoot.getElementById('admin-badge');
    const btnAdminLogout = this.shadowRoot.getElementById('btn-admin-logout');
    const input = this.shadowRoot.getElementById('composer-input') as HTMLTextAreaElement;
    const btnSend = this.shadowRoot.getElementById('btn-send');
    const btnStop = this.shadowRoot.getElementById('btn-stop');
    const btnAttach = this.shadowRoot.getElementById('btn-attach');
    const fileInput = this.shadowRoot.getElementById('file-input') as HTMLInputElement;
    const btnScreenshot = this.shadowRoot.getElementById('btn-screenshot');
    const btnMic = this.shadowRoot.getElementById('btn-mic');
    const voiceStatus = this.shadowRoot.getElementById('voice-status');
    const messagesContainer = this.shadowRoot.getElementById('messages-container');
    const messagesList = this.shadowRoot.getElementById('messages');
    const btnScrollBottom = this.shadowRoot.getElementById('btn-scroll-bottom');
    const dropOverlay = this.shadowRoot.getElementById('drop-overlay');
    const tabs = this.shadowRoot.getElementById('tabs');
    const tabBtns = this.shadowRoot.querySelectorAll('.tab-btn');

    bubble?.addEventListener('click', () => this.togglePanel());
    btnClose?.addEventListener('click', () => this.togglePanel(false));

    btnResize?.addEventListener('click', () => {
      this.setWidgetSize({ state: this.sizeState === 'expanded' ? 'default' : 'expanded' });
    });

    btnNew?.addEventListener('click', () => {
      const w = (window as any).WebsiteAgent;
      if (w) w.resetPrivateSession();
    });

    const performLogout = async () => {
      if (this.onAdminAuth) {
        await this.onAdminAuth('logout');
      } else {
        await fetch(`${this.apiBase}/api/v1/admin/auth`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'logout', sessionId: sessionStorage.getItem('agent_session_id') || '' }),
        }).catch(() => {});
      }
      this.setAdminState(false);
    };

    adminBadge?.addEventListener('click', performLogout);
    btnAdminLogout?.addEventListener('click', performLogout);

    btnAdmin?.addEventListener('click', () => {
      const isChatActive = tabBtns[0].classList.contains('active');
      if (isChatActive) {
        tabs?.classList.add('visible');
        (tabBtns[1] as HTMLElement).click();
      } else {
        tabs?.classList.remove('visible');
        (tabBtns[0] as HTMLElement).click();
      }
    });

    tabBtns.forEach(btn => {
      btn.addEventListener('click', e => {
        tabBtns.forEach(b => b.classList.remove('active'));
        const target = e.currentTarget as HTMLElement;
        target.classList.add('active');

        this.shadowRoot.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
        this.shadowRoot.getElementById(target.dataset.target!)?.classList.add('active');
      });
    });

    messagesList?.addEventListener('scroll', () => {
      if (!messagesList || !btnScrollBottom) return;
      const distFromBottom = messagesList.scrollHeight - messagesList.scrollTop - messagesList.clientHeight;
      btnScrollBottom.classList.toggle('visible', distFromBottom > 80);
    });

    btnScrollBottom?.addEventListener('click', () => {
      if (messagesList) messagesList.scrollTop = messagesList.scrollHeight;
    });

    const autoGrow = () => {
      if (!input) return;
      input.style.height = 'auto';
      input.style.height = `${Math.min(112, Math.max(24, input.scrollHeight))}px`;
    };

    const send = () => {
      const text = input.value.trim();
      const attachments = this.getPendingAttachments();
      if (!text && attachments.length === 0) return;
      input.value = '';
      autoGrow();
      this.clearPendingAttachments();
      const chips = this.shadowRoot.getElementById('starter-chips');
      if (chips) chips.style.display = 'none';
      this.onSendMessage(text || 'Please review the attached file(s).', attachments);
    };

    btnSend?.addEventListener('click', send);
    input?.addEventListener('input', autoGrow);
    input?.addEventListener('keydown', e => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        send();
      }
    });

    input?.addEventListener('paste', async (e: ClipboardEvent) => {
      const files = extractClipboardFiles(e);
      if (files.length > 0) {
        e.preventDefault();
        await this.handleIncomingFiles(files);
      }
    });

    btnAttach?.addEventListener('click', () => fileInput?.click());
    fileInput?.addEventListener('change', async () => {
      if (fileInput.files && fileInput.files.length > 0) {
        await this.handleIncomingFiles(fileInput.files);
        fileInput.value = '';
      }
    });

    btnScreenshot?.addEventListener('click', async () => {
      if (!this.onScreenshotRequest) return;
      const att = await this.onScreenshotRequest();
      if (att) this.addAttachment(att);
    });

    btnMic?.addEventListener('click', async () => {
      if (this.voice.isListening()) {
        this.voice.stopListening();
        return;
      }
      await this.voice.startListening({
        onStateChange: listening => {
          btnMic.classList.toggle('recording', listening);
          btnMic.innerHTML = listening ? ICONS.micOff : ICONS.mic;
          if (voiceStatus) {
            voiceStatus.classList.toggle('visible', listening);
            voiceStatus.textContent = listening ? 'Listening...' : '';
          }
        },
        onInterim: transcript => {
          if (voiceStatus) voiceStatus.textContent = `Listening: "${transcript}"`;
        },
        onFinal: transcript => {
          if (input) {
            input.value = input.value ? `${input.value} ${transcript}` : transcript;
            autoGrow();
            input.focus();
          }
        },
        onError: err => {
          if (voiceStatus) {
            voiceStatus.classList.add('visible');
            voiceStatus.textContent = err;
            setTimeout(() => voiceStatus.classList.remove('visible'), 3000);
          }
        },
      });
    });

    if (messagesContainer && dropOverlay) {
      messagesContainer.addEventListener('dragenter', e => {
        e.preventDefault();
        dropOverlay.classList.add('visible');
      });
      messagesContainer.addEventListener('dragover', e => {
        e.preventDefault();
        dropOverlay.classList.add('visible');
      });
      messagesContainer.addEventListener('dragleave', e => {
        if (e.target === messagesContainer || e.target === dropOverlay) {
          dropOverlay.classList.remove('visible');
        }
      });
      messagesContainer.addEventListener('drop', async (e: DragEvent) => {
        e.preventDefault();
        dropOverlay.classList.remove('visible');
        if (e.dataTransfer?.files && e.dataTransfer.files.length > 0) {
          await this.handleIncomingFiles(e.dataTransfer.files);
        }
      });
    }

    btnStop?.addEventListener('click', () => {
      if (this.stopGeneration) this.stopGeneration();
    });

    this.shadowRoot.querySelectorAll('.starter-chip').forEach(chip => {
      chip.addEventListener('click', () => {
        const text = chip.textContent || '';
        const chips = this.shadowRoot.getElementById('starter-chips');
        if (chips) chips.style.display = 'none';
        this.onSendMessage(text.trim());
      });
    });

    const pinInput = this.shadowRoot.getElementById('admin-pin') as HTMLInputElement;
    const btnLogin = this.shadowRoot.getElementById('admin-login-btn');
    const pinError = this.shadowRoot.getElementById('admin-pin-error');
    const btnSave = this.shadowRoot.getElementById('btn-save-admin') as HTMLButtonElement;
    const saveStatus = this.shadowRoot.getElementById('admin-save-status');
    const btnCrawl = this.shadowRoot.getElementById('btn-crawl') as HTMLButtonElement;
    const crawlStatus = this.shadowRoot.getElementById('admin-crawl-status');
    const btnUploadKnowledge = this.shadowRoot.getElementById('btn-upload-knowledge') as HTMLButtonElement;
    const adminFileInput = this.shadowRoot.getElementById('admin-file-input') as HTMLInputElement;
    const btnCopy = this.shadowRoot.getElementById('btn-copy-snippet') as HTMLButtonElement;
    const originInput = this.shadowRoot.getElementById('cfg-origin') as HTMLInputElement;
    if (originInput) originInput.value = window.location.origin;

    const cursorDurationRange = this.shadowRoot.getElementById('cfg-cursorDurationMs') as HTMLInputElement;
    const cursorDurationVal = this.shadowRoot.getElementById('cfg-cursorDurationMs-val');
    const cursorSpeedSelect = this.shadowRoot.getElementById('cfg-cursorSpeed') as HTMLSelectElement;

    cursorSpeedSelect?.addEventListener('change', () => {
      const map: Record<string, number> = { instant: 0, fast: 320, normal: 750, slow: 1450 };
      const ms = map[cursorSpeedSelect.value] ?? 750;
      if (cursorDurationRange) cursorDurationRange.value = String(ms);
      if (cursorDurationVal) cursorDurationVal.textContent = String(ms);
    });

    cursorDurationRange?.addEventListener('input', () => {
      if (cursorDurationVal) cursorDurationVal.textContent = cursorDurationRange.value;
    });

    const tryUnlock = async () => {
      const password = pinInput.value.trim();
      if (!password) return;

      let authResult: AdminAuthResponse = { authenticated: false };
      if (this.onAdminAuth) {
        const res = await this.onAdminAuth('login', password);
        authResult = typeof res === 'boolean' ? { authenticated: res } : res;
      } else {
        try {
          const res = await fetch(`${this.apiBase}/api/v1/admin/auth`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'login',
              sessionId: sessionStorage.getItem('agent_session_id') || '',
              password,
            }),
          });
          const data = await res.json();
          authResult = {
            authenticated: Boolean(data?.authenticated),
            error: data?.error,
            locked: Boolean(data?.locked),
            retryAfterSeconds: data?.retryAfterSeconds,
            remainingAttempts: data?.remainingAttempts,
          };
        } catch {
          authResult = { authenticated: false, error: 'Network error. Please try again.' };
        }
      }

      if (authResult.authenticated) {
        clearInterval(this.lockoutTimer);
        if (pinError) pinError.style.display = 'none';
        this.setAdminState(true);
        await this.refreshAdminOverview();
      } else if (authResult.locked && authResult.retryAfterSeconds) {
        this.showLockoutCountdown(pinError, authResult.retryAfterSeconds);
      } else if (pinError) {
        pinError.textContent = authResult.error || 'Incorrect password. Please try again.';
        pinError.style.display = 'block';
      }
    };

    btnLogin?.addEventListener('click', tryUnlock);
    pinInput?.addEventListener('keydown', e => {
      if (e.key === 'Enter') tryUnlock();
    });

    btnAdmin?.addEventListener('click', () => {
      if (originInput) originInput.value = window.location.origin;
      if (this.isAdmin) this.refreshAdminOverview();
    });

    btnCopy?.addEventListener('click', () => {
      const base = this.apiBase || window.location.origin;
      const snippet = `<script defer src="${base}/sdk/v1/widget.js" data-project-id="${this.projectId}"></script>`;
      navigator.clipboard?.writeText(snippet);
      const oldText = btnCopy.innerText;
      btnCopy.innerText = 'Copied';
      setTimeout(() => {
        btnCopy.innerText = oldText;
      }, 2500);
    });

    btnCrawl?.addEventListener('click', async () => {
      if (!this.onCrawl) return;
      btnCrawl.disabled = true;
      btnCrawl.innerText = 'Indexing...';
      try {
        const result = await this.onCrawl();
        if (result && crawlStatus) crawlStatus.innerText = `Indexed ${result.count} pages`;
        if (result?.sources) this.renderAdminSources(result.sources);
      } finally {
        btnCrawl.disabled = false;
        btnCrawl.innerText = 'Index website';
      }
    });

    btnUploadKnowledge?.addEventListener('click', () => adminFileInput?.click());
    adminFileInput?.addEventListener('change', async () => {
      const file = adminFileInput.files?.[0];
      if (!file) return;
      btnUploadKnowledge.disabled = true;
      btnUploadKnowledge.innerText = 'Uploading...';
      try {
        const [att] = await processFiles([file]);
        const res = await fetch(`${this.apiBase}/api/v1/admin/knowledge`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            type: 'file',
            name: att.name,
            mimeType: att.mimeType,
            data: att.data,
          }),
        });
        if (res.ok) {
          if (crawlStatus) crawlStatus.innerText = `Uploaded ${att.name}`;
          await this.refreshAdminOverview();
        } else if (crawlStatus) {
          crawlStatus.innerText = 'Upload failed';
        }
      } catch (err: any) {
        if (crawlStatus) crawlStatus.innerText = err?.message || 'Upload failed';
      } finally {
        adminFileInput.value = '';
        btnUploadKnowledge.disabled = false;
        btnUploadKnowledge.innerText = 'Upload Knowledge File';
      }
    });

    btnSave?.addEventListener('click', async () => {
      if (!this.onAdminSave) return;
      const cfg = {
        widgetTitle: (this.shadowRoot.getElementById('cfg-widgetTitle') as HTMLInputElement)?.value || 'Little Bob',
        welcomeMessage: (this.shadowRoot.getElementById('cfg-welcomeMessage') as HTMLInputElement)?.value || 'How can I help you today?',
        brandColor: (this.shadowRoot.getElementById('cfg-brandColor') as HTMLInputElement)?.value || '#1d4ed8',
        animatedCursor: (this.shadowRoot.getElementById('cfg-animatedCursor') as HTMLInputElement)?.checked ?? true,
        cursorSpeed: ((this.shadowRoot.getElementById('cfg-cursorSpeed') as HTMLSelectElement)?.value || 'normal') as any,
        cursorDurationMs: Number((this.shadowRoot.getElementById('cfg-cursorDurationMs') as HTMLInputElement)?.value ?? 750),
        showCursorLabel: (this.shadowRoot.getElementById('cfg-showCursorLabel') as HTMLInputElement)?.checked ?? true,
        requireConfirmation: (this.shadowRoot.getElementById('cfg-requireConfirmation') as HTMLInputElement)?.checked ?? true,
        pauseOnClose: (this.shadowRoot.getElementById('cfg-pauseOnClose') as HTMLInputElement)?.checked ?? true,
        voiceEnabled: (this.shadowRoot.getElementById('cfg-voiceEnabled') as HTMLInputElement)?.checked ?? true,
        allowScreenshots: (this.shadowRoot.getElementById('cfg-allowScreenshots') as HTMLInputElement)?.checked ?? true,
        proactiveEnabled: (this.shadowRoot.getElementById('cfg-proactiveEnabled') as HTMLInputElement)?.checked ?? false,
        proactiveDelaySeconds: Math.max(1, Math.min(120, Number((this.shadowRoot.getElementById('cfg-proactiveDelaySeconds') as HTMLInputElement)?.value ?? 5) || 5)),
        proactiveMode: ((this.shadowRoot.getElementById('cfg-proactiveMode') as HTMLSelectElement)?.value || 'teaser') as 'teaser' | 'open',
        proactiveMessage: (this.shadowRoot.getElementById('cfg-proactiveMessage') as HTMLInputElement)?.value || 'Hi! Need help exploring this page or filling out a form?',
        proactiveOncePerSession: (this.shadowRoot.getElementById('cfg-proactiveOncePerSession') as HTMLInputElement)?.checked ?? true,
        customInstructions: (this.shadowRoot.getElementById('cfg-customInstructions') as HTMLTextAreaElement)?.value || '',
        excludeSelectors: (this.shadowRoot.getElementById('cfg-excludeSelectors') as HTMLInputElement)?.value || '',
        redactSelectors: (this.shadowRoot.getElementById('cfg-redactSelectors') as HTMLInputElement)?.value || '',
      };

      this.applyConfig(cfg);

      btnSave.disabled = true;
      btnSave.innerText = 'Saving...';

      const ok = await this.onAdminSave(cfg);

      btnSave.disabled = false;
      btnSave.innerText = 'Save Settings';
      if (saveStatus) {
        saveStatus.style.display = 'inline-block';
        if (ok) {
          saveStatus.style.color = '#16a34a';
          saveStatus.innerText = 'Settings saved';
        } else {
          saveStatus.style.color = '#dc2626';
          saveStatus.innerText = 'Failed to save';
        }
        setTimeout(() => {
          saveStatus.style.display = 'none';
        }, 3500);
      }
    });
  }

  private async refreshAdminOverview() {
    try {
      const base = this.apiBase || '';
      const res = await fetch(`${base}/api/v1/admin/overview`);
      if (!res.ok) return;
      const data = await res.json();
      if (data.config) this.applyConfig(data.config);
      const modelInput = this.shadowRoot.getElementById('cfg-modelName') as HTMLInputElement | null;
      if (modelInput) modelInput.value = 'Active';
      const indexInput = this.shadowRoot.getElementById('cfg-siteIndex') as HTMLInputElement | null;
      if (indexInput) {
        indexInput.value = data.fileSearchStoreName || (Array.isArray(data.sources) && data.sources.length > 0) ? 'Connected' : 'Ready';
      }
      if (Array.isArray(data.sources)) this.renderAdminSources(data.sources);
      this.populateAdmin();
    } catch {
      // Ignore offline errors
    }
  }

  private renderAdminSources(sources: any[]) {
    const list = this.shadowRoot.getElementById('admin-sources-list');
    if (!list) return;
    if (!sources || sources.length === 0) {
      list.innerHTML = '<div style="font-size:12px; color:#71717a;">No indexed sources yet.</div>';
      return;
    }
    list.innerHTML = '';
    for (const s of sources) {
      const row = document.createElement('div');
      row.className = 'source-row';
      row.innerHTML = `
        <a href="${escapeHtml(s.url)}" target="_blank" rel="noopener noreferrer" style="display:inline-flex;align-items:center;gap:5px;color:#1d4ed8;text-decoration:none;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
          ${ICONS.fileText}<span>${escapeHtml(s.title || s.url)}</span>
        </a>
        <button type="button" class="source-del" aria-label="Delete source">Delete</button>
      `;
      row.querySelector('.source-del')?.addEventListener('click', async () => {
        try {
          const res = await fetch(
            `${this.apiBase}/api/v1/admin/knowledge?id=${encodeURIComponent(s.sourceId)}`,
            { method: 'DELETE' }
          );
          if (res.ok) row.remove();
        } catch {
          // Ignore
        }
      });
      list.appendChild(row);
    }
  }

  public populateAdmin() {
    const cfg = this.latestConfig || {};
    const getBool = (val: any, def: boolean) => {
      if (val === undefined || val === null) return def;
      if (typeof val === 'string') return val === 'true';
      return !!val;
    };

    const setChecked = (id: string, val: boolean) => {
      const el = this.shadowRoot.getElementById(id) as HTMLInputElement | null;
      if (el) el.checked = val;
    };
    const setValue = (id: string, val: string) => {
      const el = this.shadowRoot.getElementById(id) as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement | null;
      if (el) el.value = val;
    };

    setChecked('cfg-animatedCursor', getBool(cfg.animatedCursor, true));
    setChecked('cfg-showCursorLabel', getBool(cfg.showCursorLabel, true));
    setChecked('cfg-requireConfirmation', getBool(cfg.requireConfirmation, true));
    setChecked('cfg-pauseOnClose', getBool(cfg.pauseOnClose, true));
    setChecked('cfg-voiceEnabled', getBool(cfg.voiceEnabled, true));
    setChecked('cfg-allowScreenshots', getBool(cfg.allowScreenshots, true));
    setChecked('cfg-proactiveEnabled', getBool(cfg.proactiveEnabled, false));
    setChecked('cfg-proactiveOncePerSession', getBool(cfg.proactiveOncePerSession, true));

    setValue('cfg-proactiveDelaySeconds', String(typeof cfg.proactiveDelaySeconds === 'number' ? cfg.proactiveDelaySeconds : 5));
    setValue('cfg-proactiveMode', cfg.proactiveMode || 'teaser');
    setValue('cfg-proactiveMessage', cfg.proactiveMessage || 'Hi! Need help exploring this page or filling out a form?');

    setValue('cfg-cursorSpeed', cfg.cursorSpeed || 'normal');
    const ms = typeof cfg.cursorDurationMs === 'number' ? cfg.cursorDurationMs : 750;
    setValue('cfg-cursorDurationMs', String(ms));
    const msLabel = this.shadowRoot.getElementById('cfg-cursorDurationMs-val');
    if (msLabel) msLabel.textContent = String(ms);

    setValue('cfg-widgetTitle', cfg.widgetTitle || 'Little Bob');
    setValue('cfg-welcomeMessage', cfg.welcomeMessage || 'How can I help you today?');
    setValue('cfg-brandColor', cfg.brandColor || '#1d4ed8');
    setValue('cfg-customInstructions', cfg.customInstructions || '');
    setValue(
      'cfg-excludeSelectors',
      (typeof cfg.excludeSelectors === 'string'
        ? cfg.excludeSelectors
        : Array.isArray(cfg.excludeSelectors)
          ? cfg.excludeSelectors.join(', ')
          : '') || ''
    );
    setValue(
      'cfg-redactSelectors',
      (typeof cfg.redactSelectors === 'string'
        ? cfg.redactSelectors
        : Array.isArray(cfg.redactSelectors)
          ? cfg.redactSelectors.join(', ')
          : '') || ''
    );

    const originInput = this.shadowRoot.getElementById('cfg-origin') as HTMLInputElement | null;
    if (originInput) originInput.value = window.location.origin;
  }

  public togglePanel(force?: boolean) {
    clearTimeout(this.reopenTimer);
    this.reopenTimer = null;
    const panel = this.shadowRoot.getElementById('panel');
    const bubble = this.shadowRoot.getElementById('bubble');
    if (force === undefined) {
      this.isPanelOpen = !this.isPanelOpen;
      panel?.classList.toggle('open', this.isPanelOpen);
    } else {
      this.isPanelOpen = force;
      if (force) panel?.classList.add('open');
      else panel?.classList.remove('open');
    }
    if (this.isPanelOpen) {
      this.hideProactiveCallout();
    }
    if (bubble) {
      bubble.innerHTML = this.isPanelOpen ? ICONS.x : ICONS.botLg;
      bubble.setAttribute('aria-label', this.isPanelOpen ? 'Close Assistant' : 'Open Assistant');
    }
    try {
      sessionStorage.setItem('agent_panel_open', this.isPanelOpen ? 'true' : 'false');
    } catch {
      // Ignore
    }
    this.onPanelToggle?.(this.isPanelOpen);
  }

  private attachMessageActions(div: HTMLElement, rawText: string) {
    const existing = div.querySelector('.msg-actions');
    if (existing) existing.remove();

    const bar = document.createElement('div');
    bar.className = 'msg-actions';

    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className = 'msg-act-btn';
    copyBtn.setAttribute('aria-label', 'Copy reply');
    copyBtn.innerHTML = `${ICONS.copy}<span>Copy</span>`;
    copyBtn.addEventListener('click', () => {
      navigator.clipboard?.writeText(rawText);
      copyBtn.innerHTML = `${ICONS.check}<span>Copied</span>`;
      setTimeout(() => {
        copyBtn.innerHTML = `${ICONS.copy}<span>Copy</span>`;
      }, 2000);
    });

    bar.appendChild(copyBtn);
    const target = div.querySelector('.msg-agent-content') || div;
    target.appendChild(bar);
  }

  public appendMessage(
    sender: string,
    text: string,
    type: 'user' | 'agent' | 'system' = 'agent',
    attachments?: AttachmentPayload[]
  ) {
    const list = this.shadowRoot.getElementById('messages');
    if (!list) return;

    const chips = this.shadowRoot.getElementById('starter-chips');
    if (chips && type === 'user') chips.style.display = 'none';

    const div = document.createElement('div');
    div.className = `msg ${type}`;

    if (attachments && attachments.length > 0) {
      const attWrap = document.createElement('div');
      attWrap.className = 'msg-attachments';
      for (const att of attachments) {
        if (att.kind === 'image' || att.kind === 'screenshot') {
          const img = document.createElement('img');
          img.className = 'msg-thumb';
          img.src = `data:${att.mimeType};base64,${att.data}`;
          img.alt = att.name;
          attWrap.appendChild(img);
        } else {
          const chip = document.createElement('span');
          chip.className = 'msg-file-chip';
          chip.innerHTML = `${ICONS.fileText}<span>${escapeHtml(att.name)}</span>`;
          attWrap.appendChild(chip);
        }
      }
      div.appendChild(attWrap);
    }

    if (type === 'agent') {
      const row = document.createElement('div');
      row.className = 'msg-agent-row';
      row.innerHTML = `<div class="msg-agent-avatar">${ICONS.bot}</div><div class="msg-agent-content"><div class="msg-body">${renderSafeMarkdown(text)}</div></div>`;
      div.appendChild(row);
      this.attachMessageActions(div, text);
    } else {
      const body = document.createElement('div');
      body.innerText = text;
      div.appendChild(body);
    }
    list.appendChild(div);
    list.scrollTop = list.scrollHeight;
  }

  public clearMessages() {
    const list = this.shadowRoot.getElementById('messages');
    if (list) {
      const prompts: string[] =
        Array.isArray(this.latestConfig.starterPrompts) && this.latestConfig.starterPrompts.length > 0
          ? this.latestConfig.starterPrompts
          : DEFAULT_STARTER_PROMPTS;
      list.innerHTML = `
        <div class="msg agent" id="welcome-msg">
          <div class="msg-agent-row">
            <div class="msg-agent-avatar">${ICONS.bot}</div>
            <div class="msg-agent-content"><div class="msg-body">${escapeHtml(this.latestConfig.welcomeMessage || 'How can I help you today?')}</div></div>
          </div>
        </div>
        <div class="starter-chips" id="starter-chips">
          ${prompts.map(p => `<button type="button" class="starter-chip">${ICONS.sparkles}<span>${escapeHtml(p)}</span></button>`).join('')}
        </div>
      `;
      list.querySelectorAll('.starter-chip').forEach(chip => {
        chip.addEventListener('click', () => {
          const text = chip.textContent || '';
          const chps = this.shadowRoot.getElementById('starter-chips');
          if (chps) chps.style.display = 'none';
          this.appendMessage('You', text.trim(), 'user');
          this.onSendMessage(text.trim());
        });
      });
    }
  }

  private setInputState(isGenerating: boolean) {
    const btnSend = this.shadowRoot.getElementById('btn-send');
    const btnStop = this.shadowRoot.getElementById('btn-stop');
    if (btnSend && btnStop) {
      if (isGenerating) {
        btnSend.style.display = 'none';
        btnStop.style.display = 'inline-flex';
      } else {
        btnSend.style.display = 'inline-flex';
        btnStop.style.display = 'none';
      }
    }
  }

  public showThinking() {
    this.setInputState(true);
    const list = this.shadowRoot.getElementById('messages');
    if (!list) return;

    let pill = this.shadowRoot.getElementById('thinking-pill');
    if (!pill) {
      pill = document.createElement('div');
      pill.id = 'thinking-pill';
      pill.className = 'thinking-pill';
      list.appendChild(pill);
    }
    pill.innerHTML = `<div class="shimmer-dot"></div><span>Thinking...</span>`;
    list.scrollTop = list.scrollHeight;
  }

  public updateStatus(label: string) {
    const pill = this.shadowRoot.getElementById('thinking-pill');
    if (pill) {
      pill.innerHTML = `<div class="shimmer-dot"></div><span>${escapeHtml(label)}</span>`;
    }
  }

  public hideThinking() {
    // Kept for backwards compatibility
  }

  public clearStatus() {
    const pill = this.shadowRoot.getElementById('thinking-pill');
    if (pill) pill.remove();
  }

  public startStreamingMessage(id: string) {
    const list = this.shadowRoot.getElementById('messages');
    if (!list) return;
    const div = document.createElement('div');
    div.id = `msg-${id}`;
    div.className = 'msg agent';
    div.innerHTML = `<div class="msg-agent-row"><div class="msg-agent-avatar">${ICONS.bot}</div><div class="msg-agent-content"></div></div>`;
    list.appendChild(div);
  }

  public formatMessageWithCitations(text: string, citations: any[]): string {
    let html = renderSafeMarkdown(text);
    if (citations && citations.length > 0) {
      const unique = new Map();
      for (const c of citations) {
        unique.set(c.url.replace(/\/$/, ''), c);
      }
      const uniqueList = Array.from(unique.values());
      const chips = uniqueList
        .map(
          c =>
            `<a href="${escapeHtml(c.url)}" target="_blank" rel="noopener noreferrer" class="citation-chip">${ICONS.fileText}<span>${escapeHtml(c.title)}</span></a>`
        )
        .join('');
      html += `<details class="sources-disclosure"><summary>${ICONS.fileText}<span>Used ${uniqueList.length} source${uniqueList.length === 1 ? '' : 's'}</span></summary><div class="citation-chips">${chips}</div></details>`;
    }
    return html;
  }

  public updateStreamingMessage(id: string, text: string, citations: any[]) {
    this.streamingRawText.set(id, text);
    const msgDiv = this.shadowRoot.getElementById(`msg-${id}`);
    if (msgDiv) {
      const content = msgDiv.querySelector('.msg-agent-content') || msgDiv;
      content.innerHTML = this.formatMessageWithCitations(text, citations);
      const list = this.shadowRoot.getElementById('messages');
      if (list) list.scrollTop = list.scrollHeight;
    }
  }

  public endStreamingMessage(id: string) {
    this.setInputState(false);
    const msgDiv = this.shadowRoot.getElementById(`msg-${id}`);
    const raw = this.streamingRawText.get(id);
    if (msgDiv && raw) {
      this.attachMessageActions(msgDiv, raw);
      this.streamingRawText.delete(id);
    }
  }

  public showActionProgress(action: any) {
    this.setInputState(true);
    const list = this.shadowRoot.getElementById('messages');
    if (!list) return;
    const div = document.createElement('div');
    div.id = `action-${action.actionId}`;
    div.className = 'action-card';
    div.innerHTML = `
      <div class="action-left">
        <div class="action-icon pending">${ICONS.wrench}</div>
        <div class="action-text">${escapeHtml(action.summary || 'Performing action...')}</div>
      </div>
      <div class="action-status">Running</div>
    `;
    list.appendChild(div);
    list.scrollTop = list.scrollHeight;
  }

  public updateActionProgress(actionId: string, status: string) {
    const div = this.shadowRoot.getElementById(`action-${actionId}`);
    if (div) {
      const icon = div.querySelector('.action-icon');
      const statusEl = div.querySelector('.action-status');
      const ok = status === 'success';
      if (icon) {
        icon.className = `action-icon ${ok ? 'success' : 'failed'}`;
        icon.innerHTML = ok ? ICONS.checkCircle : ICONS.alertCircle;
      }
      if (statusEl) {
        statusEl.textContent = ok ? 'Done' : 'Blocked';
      }
    }
    this.setInputState(false);
  }

  public requestConfirmation(action: ActionProposal): Promise<boolean> {
    this.setInputState(false);
    return new Promise(resolve => {
      const list = this.shadowRoot.getElementById('messages');
      if (!list) return resolve(false);

      const div = document.createElement('div');
      div.className = 'confirm-card';
      div.innerHTML = `
        <div class="confirm-content">
          <div class="confirm-title">Confirmation Required</div>
          <div class="confirm-summary">${escapeHtml(action.summary)}</div>
          <div class="confirm-actions">
            <button type="button" class="btn-confirm">Approve</button>
            <button type="button" class="btn-cancel">Decline</button>
          </div>
        </div>
      `;

      const btnYes = div.querySelector('.btn-confirm');
      const btnNo = div.querySelector('.btn-cancel');

      btnYes?.addEventListener('click', () => {
        div.innerHTML = `
          <div class="action-card" style="margin:0; border:none;">
            <div class="action-left">
              <div class="action-icon success">${ICONS.checkCircle}</div>
              <div class="action-text">Approved: ${escapeHtml(action.summary)}</div>
            </div>
            <div class="action-status">Done</div>
          </div>
        `;
        resolve(true);
      });

      btnNo?.addEventListener('click', () => {
        div.innerHTML = `
          <div class="action-card" style="margin:0; border:none;">
            <div class="action-left">
              <div class="action-icon failed">${ICONS.alertCircle}</div>
              <div class="action-text">Declined: ${escapeHtml(action.summary)}</div>
            </div>
            <div class="action-status">Blocked</div>
          </div>
        `;
        resolve(false);
      });

      list.appendChild(div);
      list.scrollTop = list.scrollHeight;
    });
  }
}
