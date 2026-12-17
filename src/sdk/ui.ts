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

export class WidgetUI {
  private shadowRoot: ShadowRoot;
  private container: HTMLElement;
  private onSendMessage: (msg: string, attachments?: AttachmentPayload[]) => void;
  private onModeChange: (mode: AssistantMode) => void;
  public mode: AssistantMode = 'auto';
  public onAdminSave: ((config: any) => Promise<boolean>) | null = null;
  public onCrawl: (() => Promise<{ count: number; sources: any[] }>) | null = null;
  public onScreenshotRequest: (() => Promise<AttachmentPayload | null>) | null = null;
  public onAdminAuth: ((action: 'login' | 'logout', password?: string) => Promise<boolean>) | null = null;
  public stopGeneration: (() => void) | null = null;
  public latestConfig: any = {};
  public isAdmin: boolean = false;
  public voice: VoiceController;
  private pendingAttachments: AttachmentPayload[] = [];
  private streamingRawText = new Map<string, string>();
  private autoSpeakEnabled = false;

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
  }

  public applyConfig(cfg: any) {
    this.latestConfig = { ...this.latestConfig, ...cfg };
    const title = this.shadowRoot.querySelector('.header-title');
    if (title) title.textContent = this.latestConfig.widgetTitle || 'Assistant';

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
      welcomeMsg.textContent = this.latestConfig.welcomeMessage || 'How can I help you today?';
    }

    this.autoSpeakEnabled = Boolean(this.latestConfig.autoSpeak);
    this.updateAutoSpeakButton();

    const micBtn = this.shadowRoot.getElementById('btn-mic');
    if (micBtn) {
      micBtn.style.display = this.latestConfig.voiceEnabled === false ? 'none' : 'flex';
    }
    const shotBtn = this.shadowRoot.getElementById('btn-screenshot');
    if (shotBtn) {
      shotBtn.style.display = this.latestConfig.allowScreenshots === false ? 'none' : 'flex';
    }

    if (Array.isArray(this.latestConfig.starterPrompts) && this.latestConfig.starterPrompts.length > 0) {
      this.renderStarterChips(this.latestConfig.starterPrompts);
    }
  }

  private renderStarterChips(prompts: string[]) {
    const chipsContainer = this.shadowRoot.getElementById('starter-chips');
    if (!chipsContainer) return;
    chipsContainer.innerHTML = prompts
      .map(p => `<button class="starter-chip" type="button">${escapeHtml(p)}</button>`)
      .join('');
    chipsContainer.querySelectorAll('.starter-chip').forEach(chip => {
      chip.addEventListener('click', e => {
        const text = (e.target as HTMLElement).textContent || '';
        chipsContainer.style.display = 'none';
        this.onSendMessage(text.trim());
      });
    });
  }

  private updateAutoSpeakButton() {
    const btn = this.shadowRoot.getElementById('btn-autospeak');
    if (!btn) return;
    btn.classList.toggle('active', this.autoSpeakEnabled);
    btn.setAttribute('aria-pressed', this.autoSpeakEnabled ? 'true' : 'false');
    btn.title = this.autoSpeakEnabled ? 'Auto-speak replies: On' : 'Auto-speak replies: Off';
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

  public speakText(text: string) {
    if (!text) return;
    this.voice.speak(text, {
      rate: Number(this.latestConfig.voiceRate) || 1.0,
      voiceName: this.latestConfig.voiceName || '',
    });
  }

  private render() {
    this.shadowRoot.innerHTML = `
      <style>
        :host {
          --brand-color: #1d4ed8;
          --surface: #ffffff;
          --surface-muted: #f8fafc;
          --border-subtle: rgba(15, 23, 42, 0.08);
          --text-primary: #0f172a;
          --text-secondary: #475569;
        }
        * { box-sizing: border-box; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; }
        #bubble {
          position: fixed; bottom: 24px; right: 24px;
          width: 56px; height: 56px; border-radius: 28px;
          background: var(--brand-color, #1d4ed8); color: white;
          display: flex; align-items: center; justify-content: center;
          cursor: pointer; border: none;
          box-shadow: 0 12px 28px rgba(15, 23, 42, 0.22);
          z-index: 999999; transition: transform 0.2s cubic-bezier(0.175, 0.885, 0.32, 1.275);
        }
        #bubble:hover { transform: scale(1.07); }

        #panel {
          display: none; position: fixed; bottom: 96px; right: 24px;
          width: 420px; max-width: calc(100vw - 32px); height: 640px; max-height: calc(100vh - 112px);
          background: var(--surface); border-radius: 20px;
          border: 1px solid var(--border-subtle);
          box-shadow: 0 24px 60px rgba(15, 23, 42, 0.18), 0 4px 16px rgba(15, 23, 42, 0.06);
          z-index: 999999; flex-direction: column; overflow: hidden;
        }
        #panel.open { display: flex; }

        @media (max-width: 640px) {
          #panel {
            bottom: 0; right: 0; left: 0;
            width: 100vw; max-width: 100vw;
            height: 88vh; max-height: 88vh;
            border-radius: 20px 20px 0 0;
          }
          #bubble { bottom: 16px; right: 16px; }
        }

        .header {
          padding: 14px 16px; background: var(--surface); border-bottom: 1px solid var(--border-subtle);
          display: flex; justify-content: space-between; align-items: center; flex-shrink: 0;
        }
        .header-left { display: flex; align-items: center; gap: 10px; min-width: 0; }
        .brand-dot { width: 10px; height: 10px; background: var(--brand-color, #2563eb); border-radius: 50%; flex-shrink: 0; box-shadow: 0 0 0 3px rgba(37,99,235,0.14); }
        .header-title { font-weight: 600; font-size: 15px; color: var(--text-primary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .admin-badge {
          display: none; align-items: center; gap: 4px;
          background: #fef3c7; color: #92400e; border: 1px solid #fde68a;
          border-radius: 999px; padding: 2px 8px; font-size: 11px; font-weight: 600; cursor: pointer;
        }

        .header-right { display: flex; align-items: center; gap: 4px; }
        .btn-new {
          background: #f1f5f9; color: var(--text-secondary); border: none;
          padding: 5px 11px; border-radius: 999px; font-size: 12px; font-weight: 600;
          cursor: pointer; transition: background 0.15s;
        }
        .btn-new:hover { background: #e2e8f0; color: var(--text-primary); }
        .btn-icon {
          background: none; border: none; cursor: pointer; font-size: 15px; color: #64748b;
          display: flex; align-items: center; justify-content: center;
          width: 30px; height: 30px; border-radius: 15px; transition: background 0.15s, color 0.15s;
        }
        .btn-icon:hover { background: #f1f5f9; color: var(--text-primary); }
        .btn-icon.active { background: rgba(37,99,235,0.12); color: var(--brand-color, #2563eb); }

        .tabs { display: none; border-bottom: 1px solid var(--border-subtle); background: var(--surface-muted); flex-shrink: 0; }
        .tabs.visible { display: flex; }
        .tab-btn { flex: 1; padding: 10px 12px; border: none; background: none; cursor: pointer; font-weight: 600; font-size: 13px; color: #64748b; }
        .tab-btn.active { color: var(--brand-color, #2563eb); border-bottom: 2px solid var(--brand-color, #2563eb); }

        .tab-content { display: none; flex: 1; overflow: hidden; flex-direction: column; min-height: 0; }
        .tab-content.active { display: flex; }

        .messages-container { flex: 1; min-height: 0; display: flex; flex-direction: column; position: relative; background: #ffffff; }
        .messages { flex: 1; min-height: 0; padding: 16px; display: flex; flex-direction: column; gap: 14px; overflow-y: auto; scroll-behavior: smooth; }

        .drop-overlay {
          display: none; position: absolute; inset: 8px; border-radius: 14px;
          background: rgba(255,255,255,0.92); border: 2px dashed var(--brand-color, #2563eb);
          align-items: center; justify-content: center; flex-direction: column; gap: 8px;
          z-index: 20; color: var(--brand-color, #2563eb); font-weight: 600; font-size: 14px;
          pointer-events: none;
        }
        .drop-overlay.visible { display: flex; }

        .msg { font-size: 14px; line-height: 1.55; word-wrap: break-word; color: #1e293b; }
        .msg.user {
          align-self: flex-end; background: #f1f5f9; padding: 10px 14px;
          border-radius: 16px; border-bottom-right-radius: 4px; max-width: 86%;
        }
        .msg.agent { align-self: flex-start; max-width: 96%; }
        .msg.system { align-self: center; font-size: 12px; color: #94a3b8; margin: 4px 0; }

        .msg-attachments { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 6px; }
        .msg-thumb { width: 96px; height: 72px; object-fit: cover; border-radius: 8px; border: 1px solid #cbd5e1; }
        .msg-file-chip {
          display: inline-flex; align-items: center; gap: 4px; font-size: 12px;
          background: #ffffff; border: 1px solid #cbd5e1; border-radius: 8px; padding: 4px 8px; color: #334155;
        }

        .msg-actions { display: flex; align-items: center; gap: 6px; margin-top: 6px; opacity: 0.78; }
        .msg-actions:hover { opacity: 1; }
        .msg-act-btn {
          background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 999px;
          padding: 2px 8px; font-size: 11px; color: #475569; cursor: pointer;
          display: inline-flex; align-items: center; gap: 4px;
        }
        .msg-act-btn:hover { background: #f1f5f9; color: #0f172a; }

        .composer-wrap {
          background: var(--surface); border-top: 1px solid var(--border-subtle);
          padding: 10px 14px 12px; display: flex; flex-direction: column; gap: 8px; flex-shrink: 0;
        }
        .attachment-strip { display: none; flex-wrap: wrap; gap: 6px; }
        .attachment-strip.has-items { display: flex; }
        .att-chip {
          display: inline-flex; align-items: center; gap: 6px; background: #f1f5f9;
          border: 1px solid #cbd5e1; border-radius: 10px; padding: 4px 8px; font-size: 12px; color: #0f172a;
          max-width: 180px;
        }
        .att-chip img { width: 24px; height: 24px; object-fit: cover; border-radius: 4px; }
        .att-chip span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .att-remove { background: none; border: none; color: #64748b; cursor: pointer; font-size: 14px; padding: 0 2px; }

        .voice-status { display: none; font-size: 12px; color: #dc2626; font-weight: 500; align-items: center; gap: 6px; }
        .voice-status.visible { display: flex; }

        .composer { display: flex; align-items: flex-end; gap: 6px; }
        .composer textarea {
          flex: 1; border: 1px solid #e2e8f0; border-radius: 19px; padding: 9px 14px;
          font-size: 13.5px; resize: none; outline: none; background: #f8fafc;
          color: #0f172a; height: 38px; min-height: 38px; max-height: 110px; line-height: 20px;
          overflow-y: hidden; transition: border-color 0.2s;
        }
        .composer textarea:focus { border-color: var(--brand-color, #2563eb); background: #ffffff; }
        .composer-tool {
          background: #f8fafc; border: 1px solid #e2e8f0; color: #475569;
          width: 34px; height: 34px; border-radius: 17px; cursor: pointer;
          display: flex; align-items: center; justify-content: center; flex-shrink: 0; font-size: 15px;
        }
        .composer-tool:hover { background: #f1f5f9; color: #0f172a; }
        .composer-tool.recording { background: #fee2e2; border-color: #ef4444; color: #dc2626; animation: pulse 1.2s infinite; }

        .btn-send {
          background: var(--brand-color, #2563eb); color: white; border: none;
          width: 36px; height: 36px; border-radius: 18px; cursor: pointer;
          display: flex; align-items: center; justify-content: center; flex-shrink: 0;
        }
        .btn-stop {
          background: #ef4444; color: white; border: none;
          width: 36px; height: 36px; border-radius: 18px; cursor: pointer;
          display: none; align-items: center; justify-content: center; flex-shrink: 0;
        }

        .starter-chips { display: flex; flex-direction: column; gap: 8px; margin-top: 12px; }
        .starter-chip {
          background: #ffffff; border: 1px solid #e2e8f0; padding: 10px 14px; border-radius: 12px;
          font-size: 13.5px; color: #334155; cursor: pointer; transition: all 0.15s; text-align: left;
        }
        .starter-chip:hover { border-color: var(--brand-color, #2563eb); color: var(--brand-color, #2563eb); background: #f8fafc; }

        .thinking-pill {
          display: inline-flex; align-items: center; gap: 8px;
          background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 16px;
          padding: 6px 12px; font-size: 13px; color: #64748b; margin-bottom: 4px;
        }
        .shimmer-dot { width: 8px; height: 8px; border-radius: 4px; background: var(--brand-color, #2563eb); animation: pulse 1.5s infinite ease-in-out; }
        @keyframes pulse { 0% { opacity: 0.4; transform: scale(0.85); } 50% { opacity: 1; transform: scale(1.15); } 100% { opacity: 0.4; transform: scale(0.85); } }

        .citation-chips { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px; }
        .citation-chip {
          display: inline-flex; align-items: center; gap: 6px;
          background: #f1f5f9; border: 1px solid #e2e8f0; border-radius: 16px;
          padding: 4px 10px; font-size: 12px; color: #475569; text-decoration: none;
        }
        .citation-chip:hover { border-color: #cbd5e1; background: #e2e8f0; color: #0f172a; }

        .action-card {
          background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 10px 12px;
          margin-top: 6px; display: flex; align-items: center; gap: 10px;
          box-shadow: 0 1px 2px rgba(0,0,0,0.04);
        }
        .action-icon { display: flex; align-items: center; justify-content: center; width: 22px; height: 22px; border-radius: 11px; font-size: 12px; flex-shrink: 0; }
        .action-icon.pending { background: #e0f2fe; color: #0284c7; }
        .action-icon.success { background: #dcfce3; color: #16a34a; }
        .action-icon.failed { background: #fee2e2; color: #dc2626; }
        .action-text { font-size: 13px; color: #334155; font-weight: 500; }

        .confirm-card {
          background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; margin-top: 8px; overflow: hidden;
          box-shadow: 0 4px 8px rgba(0,0,0,0.06);
        }
        .confirm-accent { height: 4px; background: linear-gradient(90deg, #f59e0b, var(--brand-color, #2563eb)); }
        .confirm-content { padding: 14px; }
        .confirm-title { font-weight: 600; font-size: 14px; color: #0f172a; margin-bottom: 6px; }
        .confirm-summary { font-size: 13.5px; color: #475569; margin-bottom: 12px; line-height: 1.45; }
        .confirm-actions { display: flex; gap: 8px; }
        .btn-confirm { flex: 1; background: #0f172a; color: white; border: none; padding: 9px; border-radius: 8px; font-weight: 500; font-size: 13px; cursor: pointer; }
        .btn-cancel { flex: 1; background: #f1f5f9; color: #475569; border: none; padding: 9px; border-radius: 8px; font-weight: 500; font-size: 13px; cursor: pointer; }

        .admin-content { padding: 16px; overflow-y: auto; flex: 1; background: #f8fafc; flex-direction: column; gap: 12px; }
        .admin-group { background: white; padding: 14px; border-radius: 12px; border: 1px solid #e2e8f0; margin-bottom: 12px; }
        .admin-group h3 { margin: 0 0 10px 0; font-size: 13.5px; font-weight: 600; color: #0f172a; }
        .admin-field { margin-bottom: 10px; }
        .admin-field label { display: block; font-size: 12.5px; font-weight: 500; color: #475569; margin-bottom: 4px; }
        .admin-field input[type="text"],
        .admin-field input[type="password"],
        .admin-field select,
        .admin-field textarea {
          width: 100%; padding: 7px 10px; border: 1px solid #cbd5e1; border-radius: 6px; font-size: 13px; color: #0f172a; background: #ffffff;
        }
        .admin-field input[type="range"] { width: 100%; }
        .admin-field input[type="color"] { padding: 2px; border: 1px solid #cbd5e1; border-radius: 4px; height: 32px; width: 64px; }
        .admin-field.checkbox { display: flex; align-items: center; gap: 8px; }
        .admin-field.checkbox label { margin: 0; }
        .btn-secondary {
          background: #f1f5f9; color: #0f172a; border: 1px solid #cbd5e1;
          padding: 7px 12px; border-radius: 6px; cursor: pointer; font-weight: 500; font-size: 12.5px;
        }
        .btn-save {
          background: var(--brand-color, #2563eb); color: white; border: none;
          padding: 10px 16px; border-radius: 8px; font-weight: 600; cursor: pointer; width: 100%;
        }
        .source-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 6px 0; border-bottom: 1px solid #f1f5f9; font-size: 12.5px; }
        .source-del { background: none; border: none; color: #ef4444; cursor: pointer; font-size: 12px; font-weight: 600; }
      </style>

      <button id="bubble" type="button" aria-label="Open Assistant">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg>
      </button>

      <div id="panel" role="dialog" aria-label="Website Assistant">
        <div class="header">
          <div class="header-left">
            <div class="brand-dot"></div>
            <div class="header-title" id="widget-title">Assistant</div>
            <button type="button" class="admin-badge" id="admin-badge" title="Click to lock admin mode" aria-label="Admin unlocked, click to lock">Admin</button>
          </div>
          <div class="header-right">
            <button type="button" class="btn-icon" id="btn-autospeak" title="Toggle auto-speak replies" aria-label="Toggle auto-speak replies" aria-pressed="false">🔊</button>
            <button type="button" class="btn-new" id="btn-new" aria-label="Start new session">New</button>
            <button type="button" class="btn-icon" id="admin-toggle-btn" title="Admin Settings" aria-label="Open Admin Settings">⚙</button>
            <button type="button" class="btn-icon" id="btn-close" title="Close" aria-label="Close Assistant">×</button>
          </div>
        </div>

        <div class="tabs" id="tabs">
          <button type="button" class="tab-btn active" data-target="chat-tab">Chat</button>
          <button type="button" class="tab-btn" data-target="admin-tab">Admin</button>
        </div>

        <div class="tab-content active" id="chat-tab">
          <div class="messages-container" id="messages-container">
            <div class="drop-overlay" id="drop-overlay">Drop files or images to attach</div>
            <div class="messages" id="messages">
              <div class="msg agent" id="welcome-msg">How can I help you today?</div>
              <div class="starter-chips" id="starter-chips">
                ${DEFAULT_STARTER_PROMPTS.map(p => `<button type="button" class="starter-chip">${escapeHtml(p)}</button>`).join('')}
              </div>
            </div>
          </div>
          <div class="composer-wrap">
            <div class="attachment-strip" id="attachment-strip"></div>
            <div class="voice-status" id="voice-status"></div>
            <div class="composer">
              <input type="file" id="file-input" multiple accept="image/*,.pdf,.txt,.md,.csv,.json,.html" style="display:none;" aria-label="Attach files" />
              <button type="button" class="composer-tool" id="btn-attach" title="Attach file or image" aria-label="Attach file">📎</button>
              <button type="button" class="composer-tool" id="btn-screenshot" title="Capture page screenshot" aria-label="Capture page screenshot">📷</button>
              <button type="button" class="composer-tool" id="btn-mic" title="Voice input" aria-label="Voice input">🎤</button>
              <textarea id="composer-input" placeholder="Ask or paste an image..." aria-label="Message input" autocomplete="off" data-1p-ignore data-lpignore="true" rows="1"></textarea>
              <button type="button" class="btn-send" id="btn-send" aria-label="Send message">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="22" y1="2" x2="11" y2="13"></line><polygon points="22 2 15 22 11 13 2 9 22 2"></polygon></svg>
              </button>
              <button type="button" class="btn-stop" id="btn-stop" aria-label="Stop generation">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><rect x="4" y="4" width="16" height="16" rx="2" ry="2"></rect></svg>
              </button>
            </div>
          </div>
        </div>

        <div class="tab-content" id="admin-tab">
          <div id="admin-login" style="padding:20px; display:flex; flex-direction:column; gap:12px;">
            <h3 style="margin:0; font-size:16px; color:#0f172a;">Admin Access</h3>
            <p style="margin:0; font-size:13px; color:#64748b;">Enter the admin password or sign in via chat ("my password is ...").</p>
            <input type="password" id="admin-pin" autocomplete="one-time-code" data-1p-ignore data-lpignore="true" placeholder="Enter password (default: admin)" aria-label="Admin password" style="padding:9px 12px; border:1px solid #cbd5e1; border-radius:8px; font-size:14px;" />
            <button type="button" id="admin-login-btn" style="background:var(--brand-color,#2563eb); color:white; border:none; padding:9px 16px; border-radius:8px; cursor:pointer; font-weight:600;">Unlock</button>
            <div id="admin-pin-error" role="alert" style="color:#ef4444; font-size:13px; display:none;">Incorrect password. Please try again.</div>
          </div>
          <div class="admin-content" id="admin-settings" style="display:none;">
            <div class="admin-group">
              <h3>Status</h3>
              <div class="admin-field"><label>AI Engine</label><input type="text" id="cfg-modelName" value="Active" disabled style="background:#f1f5f9; color:#64748b;"></div>
              <div class="admin-field"><label>Site Index</label><input type="text" id="cfg-siteIndex" value="Ready" disabled style="background:#f1f5f9; color:#64748b;"></div>
              <div class="admin-field"><label>Current Origin</label><input type="text" id="cfg-origin" disabled style="background:#f1f5f9; color:#64748b;"></div>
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
              <div class="admin-field checkbox"><input type="checkbox" id="cfg-voiceEnabled"><label for="cfg-voiceEnabled">Voice Enabled</label></div>
              <div class="admin-field checkbox"><input type="checkbox" id="cfg-autoSpeak"><label for="cfg-autoSpeak">Auto-Speak Replies</label></div>
              <div class="admin-field">
                <label for="cfg-voiceRate">Speech Rate (<span id="cfg-voiceRate-val">1.0</span>x)</label>
                <input type="range" id="cfg-voiceRate" min="0.5" max="2.0" step="0.1" value="1.0">
              </div>
              <div class="admin-field checkbox"><input type="checkbox" id="cfg-allowScreenshots"><label for="cfg-allowScreenshots">Allow Page Screenshots</label></div>
            </div>
            <div class="admin-group">
              <h3>AI Instructions</h3>
              <div class="admin-field">
                <label for="cfg-customInstructions">Custom Instructions</label>
                <textarea id="cfg-customInstructions" rows="3" placeholder="e.g. Always reply in Estonian and keep answers brief."></textarea>
              </div>
            </div>
            <div class="admin-group">
              <h3>Knowledge Base</h3>
              <div style="display:flex; flex-wrap:wrap; gap:8px; align-items:center;">
                <button type="button" id="btn-crawl" class="btn-secondary">Index website</button>
                <input type="file" id="admin-file-input" accept=".pdf,.txt,.md,.csv,.json,.html" style="display:none;" />
                <button type="button" id="btn-upload-knowledge" class="btn-secondary">Upload Knowledge File</button>
              </div>
              <div id="admin-crawl-status" style="margin-top:8px; font-size:12.5px; color:#15803d;"></div>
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
              <span id="admin-save-status" style="display:none; font-size:13px; font-weight:500; text-align:center;"></span>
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
          : `<span>📄</span>`;
      chip.innerHTML = `${preview}<span>${escapeHtml(att.name)}</span><button type="button" class="att-remove" aria-label="Remove attachment">×</button>`;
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

  private setupEvents() {
    const bubble = this.shadowRoot.getElementById('bubble');
    const btnClose = this.shadowRoot.getElementById('btn-close');
    const btnNew = this.shadowRoot.getElementById('btn-new');
    const btnAdmin = this.shadowRoot.getElementById('admin-toggle-btn');
    const adminBadge = this.shadowRoot.getElementById('admin-badge');
    const btnAutoSpeak = this.shadowRoot.getElementById('btn-autospeak');
    const input = this.shadowRoot.getElementById('composer-input') as HTMLTextAreaElement;
    const btnSend = this.shadowRoot.getElementById('btn-send');
    const btnStop = this.shadowRoot.getElementById('btn-stop');
    const btnAttach = this.shadowRoot.getElementById('btn-attach');
    const fileInput = this.shadowRoot.getElementById('file-input') as HTMLInputElement;
    const btnScreenshot = this.shadowRoot.getElementById('btn-screenshot');
    const btnMic = this.shadowRoot.getElementById('btn-mic');
    const voiceStatus = this.shadowRoot.getElementById('voice-status');
    const messagesContainer = this.shadowRoot.getElementById('messages-container');
    const dropOverlay = this.shadowRoot.getElementById('drop-overlay');
    const tabs = this.shadowRoot.getElementById('tabs');
    const tabBtns = this.shadowRoot.querySelectorAll('.tab-btn');

    bubble?.addEventListener('click', () => this.togglePanel());
    btnClose?.addEventListener('click', () => this.togglePanel(false));

    btnNew?.addEventListener('click', () => {
      const w = (window as any).WebsiteAgent;
      if (w) w.resetPrivateSession();
    });

    btnAutoSpeak?.addEventListener('click', () => {
      this.autoSpeakEnabled = !this.autoSpeakEnabled;
      this.latestConfig.autoSpeak = this.autoSpeakEnabled;
      this.updateAutoSpeakButton();
      if (!this.autoSpeakEnabled) this.voice.stopSpeaking();
    });

    adminBadge?.addEventListener('click', async () => {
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
    });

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
        const target = e.target as HTMLElement;
        target.classList.add('active');

        this.shadowRoot.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
        this.shadowRoot.getElementById(target.dataset.target!)?.classList.add('active');
      });
    });

    const send = () => {
      const text = input.value.trim();
      const attachments = this.getPendingAttachments();
      if (!text && attachments.length === 0) return;
      input.value = '';
      this.clearPendingAttachments();
      const chips = this.shadowRoot.getElementById('starter-chips');
      if (chips) chips.style.display = 'none';
      this.onSendMessage(text || 'Please review the attached file(s).', attachments);
    };

    btnSend?.addEventListener('click', send);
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
          if (voiceStatus) {
            voiceStatus.classList.toggle('visible', listening);
            if (listening) voiceStatus.textContent = 'Listening...';
            else voiceStatus.textContent = '';
          }
        },
        onInterim: transcript => {
          if (voiceStatus) voiceStatus.textContent = `Listening: "${transcript}"`;
        },
        onFinal: transcript => {
          if (input) {
            input.value = input.value ? `${input.value} ${transcript}` : transcript;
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
      chip.addEventListener('click', e => {
        const text = (e.target as HTMLElement).textContent || '';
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
    const voiceRateRange = this.shadowRoot.getElementById('cfg-voiceRate') as HTMLInputElement;
    const voiceRateVal = this.shadowRoot.getElementById('cfg-voiceRate-val');

    cursorSpeedSelect?.addEventListener('change', () => {
      const map: Record<string, number> = { instant: 0, fast: 320, normal: 750, slow: 1450 };
      const ms = map[cursorSpeedSelect.value] ?? 750;
      if (cursorDurationRange) cursorDurationRange.value = String(ms);
      if (cursorDurationVal) cursorDurationVal.textContent = String(ms);
    });

    cursorDurationRange?.addEventListener('input', () => {
      if (cursorDurationVal) cursorDurationVal.textContent = cursorDurationRange.value;
    });

    voiceRateRange?.addEventListener('input', () => {
      if (voiceRateVal) voiceRateVal.textContent = Number(voiceRateRange.value).toFixed(1);
    });

    const tryUnlock = async () => {
      const password = pinInput.value.trim();
      if (!password) return;

      let authenticated = false;
      if (this.onAdminAuth) {
        authenticated = await this.onAdminAuth('login', password);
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
          if (res.ok) {
            const data = await res.json();
            authenticated = Boolean(data.authenticated);
          }
        } catch {
          authenticated = false;
        }
      }

      if (authenticated) {
        if (pinError) pinError.style.display = 'none';
        this.setAdminState(true);
        await this.refreshAdminOverview();
      } else if (pinError) {
        pinError.textContent = 'Incorrect password. Please try again.';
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
      btnCopy.innerText = '✓ Copied!';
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
        if (result && crawlStatus) crawlStatus.innerText = `✓ Indexed ${result.count} pages`;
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
          if (crawlStatus) crawlStatus.innerText = `✓ Uploaded ${att.name}`;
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
        widgetTitle: (this.shadowRoot.getElementById('cfg-widgetTitle') as HTMLInputElement)?.value || 'Assistant',
        welcomeMessage: (this.shadowRoot.getElementById('cfg-welcomeMessage') as HTMLInputElement)?.value || 'How can I help you today?',
        brandColor: (this.shadowRoot.getElementById('cfg-brandColor') as HTMLInputElement)?.value || '#1d4ed8',
        animatedCursor: (this.shadowRoot.getElementById('cfg-animatedCursor') as HTMLInputElement)?.checked ?? true,
        cursorSpeed: ((this.shadowRoot.getElementById('cfg-cursorSpeed') as HTMLSelectElement)?.value || 'normal') as any,
        cursorDurationMs: Number((this.shadowRoot.getElementById('cfg-cursorDurationMs') as HTMLInputElement)?.value ?? 750),
        showCursorLabel: (this.shadowRoot.getElementById('cfg-showCursorLabel') as HTMLInputElement)?.checked ?? true,
        requireConfirmation: (this.shadowRoot.getElementById('cfg-requireConfirmation') as HTMLInputElement)?.checked ?? true,
        pauseOnClose: (this.shadowRoot.getElementById('cfg-pauseOnClose') as HTMLInputElement)?.checked ?? true,
        voiceEnabled: (this.shadowRoot.getElementById('cfg-voiceEnabled') as HTMLInputElement)?.checked ?? true,
        autoSpeak: (this.shadowRoot.getElementById('cfg-autoSpeak') as HTMLInputElement)?.checked ?? false,
        voiceRate: Number((this.shadowRoot.getElementById('cfg-voiceRate') as HTMLInputElement)?.value ?? 1.0),
        allowScreenshots: (this.shadowRoot.getElementById('cfg-allowScreenshots') as HTMLInputElement)?.checked ?? true,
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
          saveStatus.style.color = '#15803d';
          saveStatus.innerText = '✓ Settings saved';
        } else {
          saveStatus.style.color = '#ef4444';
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
      list.innerHTML = '<div style="font-size:12px; color:#94a3b8;">No indexed sources yet.</div>';
      return;
    }
    list.innerHTML = '';
    for (const s of sources) {
      const row = document.createElement('div');
      row.className = 'source-row';
      row.innerHTML = `
        <a href="${escapeHtml(s.url)}" target="_blank" rel="noopener noreferrer" style="color:#2563eb; text-decoration:none; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">
          📄 ${escapeHtml(s.title || s.url)}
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
    setChecked('cfg-autoSpeak', getBool(cfg.autoSpeak, false));
    setChecked('cfg-allowScreenshots', getBool(cfg.allowScreenshots, true));

    setValue('cfg-cursorSpeed', cfg.cursorSpeed || 'normal');
    const ms = typeof cfg.cursorDurationMs === 'number' ? cfg.cursorDurationMs : 750;
    setValue('cfg-cursorDurationMs', String(ms));
    const msLabel = this.shadowRoot.getElementById('cfg-cursorDurationMs-val');
    if (msLabel) msLabel.textContent = String(ms);

    const rate = typeof cfg.voiceRate === 'number' ? cfg.voiceRate : 1.0;
    setValue('cfg-voiceRate', String(rate));
    const rateLabel = this.shadowRoot.getElementById('cfg-voiceRate-val');
    if (rateLabel) rateLabel.textContent = rate.toFixed(1);

    setValue('cfg-widgetTitle', cfg.widgetTitle || 'Assistant');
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
    const panel = this.shadowRoot.getElementById('panel');
    if (force === undefined) {
      panel?.classList.toggle('open');
    } else {
      force ? panel?.classList.add('open') : panel?.classList.remove('open');
    }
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
    copyBtn.textContent = 'Copy';
    copyBtn.addEventListener('click', () => {
      navigator.clipboard?.writeText(rawText);
      copyBtn.textContent = '✓ Copied';
      setTimeout(() => {
        copyBtn.textContent = 'Copy';
      }, 2000);
    });

    const speakBtn = document.createElement('button');
    speakBtn.type = 'button';
    speakBtn.className = 'msg-act-btn';
    speakBtn.setAttribute('aria-label', 'Speak reply');
    speakBtn.textContent = '🔊 Speak';
    let speaking = false;
    speakBtn.addEventListener('click', () => {
      if (speaking) {
        this.voice.stopSpeaking();
        speaking = false;
        speakBtn.textContent = '🔊 Speak';
      } else {
        speaking = true;
        speakBtn.textContent = '⏹ Stop';
        this.voice.speak(rawText, {
          rate: Number(this.latestConfig.voiceRate) || 1.0,
          voiceName: this.latestConfig.voiceName || '',
          onEnd: () => {
            speaking = false;
            speakBtn.textContent = '🔊 Speak';
          },
        });
      }
    });

    bar.appendChild(copyBtn);
    bar.appendChild(speakBtn);
    div.appendChild(bar);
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
          chip.textContent = `📄 ${att.name}`;
          attWrap.appendChild(chip);
        }
      }
      div.appendChild(attWrap);
    }

    if (type === 'agent') {
      const body = document.createElement('div');
      body.className = 'msg-body';
      body.innerHTML = renderSafeMarkdown(text);
      div.appendChild(body);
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
        <div class="msg agent" id="welcome-msg">${escapeHtml(this.latestConfig.welcomeMessage || 'How can I help you today?')}</div>
        <div class="starter-chips" id="starter-chips">
          ${prompts.map(p => `<button type="button" class="starter-chip">${escapeHtml(p)}</button>`).join('')}
        </div>
      `;
      list.querySelectorAll('.starter-chip').forEach(chip => {
        chip.addEventListener('click', e => {
          const text = (e.target as HTMLElement).textContent || '';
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
        btnStop.style.display = 'flex';
      } else {
        btnSend.style.display = 'flex';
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
    list.appendChild(div);
  }

  public formatMessageWithCitations(text: string, citations: any[]): string {
    let html = renderSafeMarkdown(text);
    if (citations && citations.length > 0) {
      const unique = new Map();
      for (const c of citations) {
        unique.set(c.url.replace(/\/$/, ''), c);
      }
      const chips = Array.from(unique.values())
        .map(
          c =>
            `<a href="${escapeHtml(c.url)}" target="_blank" rel="noopener noreferrer" class="citation-chip">📄 ${escapeHtml(c.title)}</a>`
        )
        .join('');
      html += `<div class="citation-chips">${chips}</div>`;
    }
    return html;
  }

  public updateStreamingMessage(id: string, text: string, citations: any[]) {
    this.streamingRawText.set(id, text);
    const msgDiv = this.shadowRoot.getElementById(`msg-${id}`);
    if (msgDiv) {
      msgDiv.innerHTML = this.formatMessageWithCitations(text, citations);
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
      <div class="action-icon pending"><div class="shimmer-dot" style="background:#0284c7;"></div></div>
      <div class="action-text">${escapeHtml(action.summary || 'Performing action...')}</div>
    `;
    list.appendChild(div);
    list.scrollTop = list.scrollHeight;
  }

  public updateActionProgress(actionId: string, status: string) {
    const div = this.shadowRoot.getElementById(`action-${actionId}`);
    if (div) {
      const icon = div.querySelector('.action-icon');
      if (icon) {
        icon.className = `action-icon ${status === 'success' ? 'success' : 'failed'}`;
        icon.innerHTML = status === 'success' ? '✓' : '✗';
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
        <div class="confirm-accent"></div>
        <div class="confirm-content">
          <div class="confirm-title">Confirmation Required</div>
          <div class="confirm-summary">${escapeHtml(action.summary)}</div>
          <div class="confirm-actions">
            <button type="button" class="btn-confirm">Confirm & Submit</button>
            <button type="button" class="btn-cancel">Cancel</button>
          </div>
        </div>
      `;

      const btnYes = div.querySelector('.btn-confirm');
      const btnNo = div.querySelector('.btn-cancel');

      btnYes?.addEventListener('click', () => {
        div.innerHTML = `
          <div class="action-card" style="margin:0; border:none; box-shadow:none; padding:12px 16px;">
            <div class="action-icon success">✓</div>
            <div class="action-text">Confirmed: ${escapeHtml(action.summary)}</div>
          </div>
        `;
        resolve(true);
      });

      btnNo?.addEventListener('click', () => {
        div.innerHTML = `
          <div class="action-card" style="margin:0; border:none; box-shadow:none; padding:12px 16px;">
            <div class="action-icon failed">✗</div>
            <div class="action-text">Cancelled: ${escapeHtml(action.summary)}</div>
          </div>
        `;
        resolve(false);
      });

      list.appendChild(div);
      list.scrollTop = list.scrollHeight;
    });
  }
}
