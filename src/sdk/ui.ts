import { ActionProposal, AssistantMode } from '../shared/contracts';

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

export class WidgetUI {
  private shadowRoot: ShadowRoot;
  private container: HTMLElement;
  private onSendMessage: (msg: string) => void;
  private onModeChange: (mode: AssistantMode) => void;
  public mode: AssistantMode = 'auto';
  public onAdminSave: ((config: any) => Promise<boolean>) | null = null;
  public onCrawl: (() => void) | null = null;
  public latestConfig: any = {};
  public applyConfig(cfg: any) {
    this.latestConfig = cfg;
    const title = this.shadowRoot.querySelector('.header-title');
    if (title) title.textContent = cfg.widgetTitle || 'Assistant';
    
    if (cfg.brandColor) {
       this.container.style.setProperty('--brand-color', cfg.brandColor);
       try { (this.shadowRoot.querySelector('style') as HTMLStyleElement)?.sheet?.insertRule(`:host { --brand-color: ${cfg.brandColor}; }`, 0); } catch(e){}
    }

    const welcomeMsg = this.shadowRoot.getElementById('welcome-msg');
    if (welcomeMsg && this.shadowRoot.querySelectorAll('.msg').length === 1) {
       welcomeMsg.textContent = cfg.welcomeMessage || 'How can I help you today?';
    }
  }
  public stopGeneration: (() => void) | null = null;
  
  constructor(onSendMessage: (msg: string) => void, onModeChange: (mode: AssistantMode) => void, public projectId: string = 'site_demo_nordic_travel', public apiBase: string = '') {
    this.onSendMessage = onSendMessage;
    this.onModeChange = onModeChange;
    this.container = document.createElement('div');
    this.container.id = 'website-agent-widget';
    document.body.appendChild(this.container);
    this.shadowRoot = this.container.attachShadow({ mode: 'open' });
    this.render();
  }

  private render() {
    this.shadowRoot.innerHTML = `
      <style>
        * { box-sizing: border-box; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; }
        #bubble {
          position: fixed; bottom: 24px; right: 24px;
          width: 56px; height: 56px; border-radius: 28px;
          background: var(--brand-color, #2563eb); color: white;
          display: flex; align-items: center; justify-content: center;
          cursor: pointer; box-shadow: 0 10px 25px rgba(37,99,235,0.3);
          z-index: 999999; transition: transform 0.2s cubic-bezier(0.175, 0.885, 0.32, 1.275);
        }
        #bubble:hover { transform: scale(1.08); }
        
        #panel {
          display: none; position: fixed; bottom: 96px; right: 24px;
          width: 400px; max-width: calc(100vw - 32px); height: 600px; max-height: calc(100vh - 104px);
          background: #ffffff; border-radius: 18px;
          border: 1px solid rgba(15, 23, 42, 0.08);
          box-shadow: 0 20px 50px rgba(15, 23, 42, 0.16), 0 4px 12px rgba(15, 23, 42, 0.06);
          z-index: 999999; flex-direction: column; overflow: hidden;
        }
        #panel.open { display: flex; }
        
        .header {
          padding: 16px 20px; background: #ffffff; border-bottom: 1px solid rgba(15,23,42,0.06);
          display: flex; justify-content: space-between; align-items: center;
        }
        .header-left { display: flex; align-items: center; gap: 10px; }
        .brand-dot { width: 10px; height: 10px; background: var(--brand-color, #2563eb); border-radius: 5px; }
        .header-title { font-weight: 600; font-size: 16px; color: #0f172a; }
        
        .header-right { display: flex; align-items: center; gap: 8px; }
        .btn-new { background: #f1f5f9; color: #475569; border: none; padding: 4px 12px; border-radius: 16px; font-size: 13px; font-weight: 500; cursor: pointer; transition: background 0.2s; }
        .btn-new:hover { background: #e2e8f0; color: #0f172a; }
        .btn-icon { background: none; border: none; cursor: pointer; font-size: 16px; color: #64748b; display: flex; align-items: center; justify-content: center; width: 28px; height: 28px; border-radius: 14px; transition: background 0.2s; }
        .btn-icon:hover { background: #f1f5f9; color: #0f172a; }
        
        .tabs { display: none; border-bottom: 1px solid rgba(15,23,42,0.06); background: #f8fafc; flex-shrink: 0; }
        .tabs.visible { display: flex; }
        .tab-btn { flex: 1; padding: 12px; border: none; background: none; cursor: pointer; font-weight: 600; font-size: 13px; color: #64748b; }
        .tab-btn.active { color: var(--brand-color, #2563eb); border-bottom: 2px solid var(--brand-color, #2563eb); }
        
        .tab-content { display: none; flex: 1; overflow: hidden; flex-direction: column; min-height: 0; }
        .tab-content.active { display: flex; }
        
        .messages-container { flex: 1; min-height: 0; display: flex; flex-direction: column; position: relative; }
        .messages { flex: 1; min-height: 0; padding: 20px; display: flex; flex-direction: column; gap: 16px; overflow-y: auto; scroll-behavior: smooth; }
        
        .msg { font-size: 14.5px; line-height: 1.55; word-wrap: break-word; color: #1e293b; }
        .msg.user { align-self: flex-end; background: #f1f5f9; padding: 12px 16px; border-radius: 16px; border-bottom-right-radius: 4px; max-width: 85%; }
        .msg.agent { align-self: flex-start; max-width: 95%; }
        .msg.system { align-self: center; font-size: 12px; color: #94a3b8; margin: 8px 0; }
        
        .composer { padding: 16px 20px; background: #ffffff; border-top: 1px solid rgba(15,23,42,0.06); display: flex; align-items: center; gap: 12px; flex-shrink: 0; }
        .composer textarea { 
          flex: 1; border: 1px solid #e2e8f0; border-radius: 24px; padding: 10px 16px; 
          font-size: 14px; resize: none; outline: none; background: #f8fafc; 
          color: #0f172a; height: 44px; line-height: 22px; transition: border-color 0.2s;
        }
        .composer textarea:focus { border-color: var(--brand-color, #2563eb); background: #ffffff; }
        .btn-send { background: var(--brand-color, #2563eb); color: white; border: none; width: 36px; height: 36px; border-radius: 18px; cursor: pointer; display: flex; align-items: center; justify-content: center; flex-shrink: 0; transition: transform 0.1s; }
        .btn-send:hover { transform: scale(1.05); }
        .btn-stop { background: #ef4444; color: white; border: none; width: 36px; height: 36px; border-radius: 18px; cursor: pointer; display: none; align-items: center; justify-content: center; flex-shrink: 0; transition: transform 0.1s; }
        .btn-stop:hover { transform: scale(1.05); }
        
        .starter-chips { display: flex; flex-direction: column; gap: 8px; margin-top: 24px; }
        .starter-chip { background: #ffffff; border: 1px solid #e2e8f0; padding: 12px 16px; border-radius: 12px; font-size: 14px; color: #334155; cursor: pointer; transition: all 0.2s; text-align: left; }
        .starter-chip:hover { border-color: var(--brand-color, #2563eb); color: var(--brand-color, #2563eb); background: #f8fafc; }
        
        .thinking-pill { 
          display: inline-flex; align-items: center; gap: 8px; 
          background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 16px; 
          padding: 6px 12px; font-size: 13px; color: #64748b; margin-bottom: 8px;
        }
        .shimmer-dot { width: 8px; height: 8px; border-radius: 4px; background: var(--brand-color, #2563eb); animation: pulse 1.5s infinite ease-in-out; }
        @keyframes pulse { 0% { opacity: 0.4; transform: scale(0.8); } 50% { opacity: 1; transform: scale(1.2); } 100% { opacity: 0.4; transform: scale(0.8); } }
        
        .citation-chips { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 12px; }
        .citation-chip { 
          display: inline-flex; align-items: center; gap: 6px; 
          background: #f1f5f9; border: 1px solid #e2e8f0; border-radius: 16px; 
          padding: 4px 10px; font-size: 12px; color: #475569; text-decoration: none; transition: all 0.2s;
        }
        .citation-chip:hover { border-color: #cbd5e1; background: #e2e8f0; color: #0f172a; }
        
        .action-card {
          background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 12px; margin-top: 8px; display: flex; align-items: center; gap: 12px;
          box-shadow: 0 1px 2px rgba(0,0,0,0.05);
        }
        .action-icon { display: flex; align-items: center; justify-content: center; width: 24px; height: 24px; border-radius: 12px; font-size: 12px; }
        .action-icon.pending { background: #e0f2fe; color: #0284c7; }
        .action-icon.success { background: #dcfce3; color: #16a34a; }
        .action-icon.failed { background: #fee2e2; color: #dc2626; }
        .action-text { font-size: 13.5px; color: #334155; font-weight: 500; }
        
        .confirm-card {
          background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 0; margin-top: 12px; overflow: hidden;
          box-shadow: 0 4px 6px -1px rgba(0,0,0,0.1), 0 2px 4px -1px rgba(0,0,0,0.06);
        }
        .confirm-accent { height: 4px; background: linear-gradient(90deg, #f59e0b, #3b82f6); }
        .confirm-content { padding: 16px; }
        .confirm-title { font-weight: 600; font-size: 15px; color: #0f172a; margin-bottom: 8px; }
        .confirm-summary { font-size: 14px; color: #475569; margin-bottom: 16px; line-height: 1.5; }
        .confirm-actions { display: flex; gap: 8px; }
        .btn-confirm { flex: 1; background: #0f172a; color: white; border: none; padding: 10px; border-radius: 8px; font-weight: 500; font-size: 14px; cursor: pointer; transition: background 0.2s; }
        .btn-confirm:hover { background: #1e293b; }
        .btn-cancel { flex: 1; background: #f1f5f9; color: #475569; border: none; padding: 10px; border-radius: 8px; font-weight: 500; font-size: 14px; cursor: pointer; transition: background 0.2s; }
        .btn-cancel:hover { background: #e2e8f0; color: #0f172a; }
        
        .admin-content { padding: 20px; overflow-y: auto; flex: 1; background: #f8fafc; }
        .admin-group { background: white; padding: 16px; border-radius: 12px; border: 1px solid #e2e8f0; margin-bottom: 16px; }
        .admin-group h3 { margin: 0 0 12px 0; font-size: 14px; color: #0f172a; }
        .admin-field { margin-bottom: 12px; }
        .admin-field label { display: block; font-size: 13px; font-weight: 500; color: #475569; margin-bottom: 4px; }
        .admin-field input[type="text"] { width: 100%; padding: 8px 12px; border: 1px solid #cbd5e1; border-radius: 6px; font-size: 13px; }
        .admin-field input[type="color"] { padding: 2px; border: 1px solid #cbd5e1; border-radius: 4px; height: 32px; }
        .admin-field.checkbox { display: flex; align-items: center; gap: 8px; }
        .admin-field.checkbox label { margin: 0; }
        .btn-save { background: #0f172a; color: white; border: none; padding: 10px 16px; border-radius: 6px; font-weight: 500; cursor: pointer; width: 100%; }
        
      </style>

      <div id="bubble">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg>
      </div>

      <div id="panel">
        <div class="header">
          <div class="header-left">
            <div class="brand-dot"></div>
            <div class="header-title" id="widget-title">Assistant</div>
          </div>
          <div class="header-right">
            <button class="btn-new" id="btn-new">New</button>
            <button class="btn-icon" id="admin-toggle-btn" title="Admin">⚙</button>
            <button class="btn-icon" id="btn-close" title="Close">×</button>
          </div>
        </div>
        
        <div class="tabs" id="tabs">
          <button class="tab-btn active" data-target="chat-tab">Chat</button>
          <button class="tab-btn" data-target="admin-tab">Admin</button>
        </div>
        
        <div class="tab-content active" id="chat-tab">
          <div class="messages-container">
            <div class="messages" id="messages">
              <div class="msg agent" id="welcome-msg">How can I help you today?</div>
              <div class="starter-chips" id="starter-chips">
                <button class="starter-chip">Explain policy exclusions</button>
                <button class="starter-chip">Help me fill the quote form</button>
              </div>
            </div>
          </div>
          <div class="composer">
            <textarea id="composer-input" placeholder="Type a message..." autocomplete="off" data-1p-ignore data-lpignore="true" rows="1"></textarea>
            <button class="btn-send" id="btn-send">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="22" y1="2" x2="11" y2="13"></line><polygon points="22 2 15 22 11 13 2 9 22 2"></polygon></svg>
            </button>
            <button class="btn-stop" id="btn-stop">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><rect x="4" y="4" width="16" height="16" rx="2" ry="2"></rect></svg>
            </button>
          </div>
        </div>
        
        <div class="tab-content" id="admin-tab">
          <div id="admin-login" style="padding:20px; display:flex; flex-direction:column; gap:12px;">
            <h3>Admin Access</h3>
            <input type="password" id="admin-pin" autocomplete="one-time-code" data-1p-ignore data-lpignore="true" placeholder="Enter PIN (default: admin)" style="padding:8px 12px; border:1px solid #cbd5e1; border-radius:6px; font-size:14px;" />
            <button id="admin-login-btn" style="background:var(--brand-color,#2563eb); color:white; border:none; padding:8px 16px; border-radius:6px; cursor:pointer; font-weight:500;">Unlock</button>
            <div id="admin-pin-error" role="alert" style="color:#ef4444; font-size:13px; display:none;">Incorrect PIN. Please try again.</div>
          </div>
          <div class="admin-content" id="admin-settings" style="display:none;">
            <div class="admin-group">
              <h3>Status</h3>
              <div class="admin-field"><label>Active Model</label><input type="text" value="Google Gemini Interactions API (gemini-4-hydrogen)" disabled style="background:#f1f5f9; color:#64748b;"></div>
              <div class="admin-field"><label>Current Origin</label><input type="text" id="cfg-origin" disabled style="background:#f1f5f9; color:#64748b;"></div>
            </div>
            <div class="admin-group">
              <h3>Appearance</h3>
              <div class="admin-field"><label>Widget Title</label><input type="text" id="cfg-widgetTitle"></div>
              <div class="admin-field"><label>Welcome Message</label><input type="text" id="cfg-welcomeMessage"></div>
              <div class="admin-field"><label>Brand Color</label><input type="color" id="cfg-brandColor"></div>
            </div>
            <div class="admin-group">
              <h3>Behavior & Cursor</h3>
              <div class="admin-field checkbox"><input type="checkbox" id="cfg-animatedCursor"><label>Show Animated Cursor</label></div>
              <div class="admin-field checkbox"><input type="checkbox" id="cfg-requireConfirmation"><label>Require Confirmation</label></div>
              <div class="admin-field checkbox"><input type="checkbox" id="cfg-pauseOnClose"><label>Pause on Close</label></div>
            </div>
            <div class="admin-group">
              <h3>No-code Rules</h3>
              <div class="admin-field"><label>Exclude Selectors (comma separated)</label><input type="text" id="cfg-excludeSelectors"></div>
              <div class="admin-field"><label>Redact Value Selectors (comma separated)</label><input type="text" id="cfg-redactSelectors"></div>
            </div>
            <div class="admin-group">
              <h3>Knowledge Base</h3>
              <button id="btn-crawl" style="background:#f1f5f9; color:#0f172a; border:1px solid #cbd5e1; padding:8px 16px; border-radius:6px; cursor:pointer; font-weight:500;">Index this website</button>
              <div id="admin-crawl-status" style="display:inline-block; margin-left:12px; font-size:13px; color:#15803d;"></div>
              <div id="admin-sources-list" style="margin-top: 8px;"></div>
            </div>
            <div class="admin-group">
              <h3>Embed Snippet</h3>
              <button id="btn-copy-snippet" style="background:#f1f5f9; color:#0f172a; border:1px solid #cbd5e1; padding:8px 16px; border-radius:6px; cursor:pointer; font-weight:500;">Copy Script Tag</button>
            </div>
            <div style="display:flex; align-items:center; gap:12px; margin-top:16px;">
               <button class="btn-save" id="btn-save-admin" style="background:var(--brand-color,#2563eb); color:white; border:none; padding:10px 20px; border-radius:6px; cursor:pointer; font-weight:500;">Save Settings</button>
               <span id="admin-save-status" style="display:none; font-size:14px; font-weight:500;"></span>
            </div>
          </div>
        </div>
      </div>
    `;

    this.setupEvents();
  }

  private setupEvents() {
    const bubble = this.shadowRoot.getElementById('bubble');
    const btnClose = this.shadowRoot.getElementById('btn-close');
    const btnNew = this.shadowRoot.getElementById('btn-new');
    const btnAdmin = this.shadowRoot.getElementById('admin-toggle-btn');
    const input = this.shadowRoot.getElementById('composer-input') as HTMLTextAreaElement;
    const btnSend = this.shadowRoot.getElementById('btn-send');
    const btnStop = this.shadowRoot.getElementById('btn-stop');
    const tabs = this.shadowRoot.getElementById('tabs');
    const tabBtns = this.shadowRoot.querySelectorAll('.tab-btn');
    const starterChips = this.shadowRoot.querySelectorAll('.starter-chip');

    bubble?.addEventListener('click', () => this.togglePanel());
    btnClose?.addEventListener('click', () => this.togglePanel(false));
    
    btnNew?.addEventListener('click', () => {
       const w = (window as any).WebsiteAgent;
       if (w) w.resetPrivateSession();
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
      btn.addEventListener('click', (e) => {
        tabBtns.forEach(b => b.classList.remove('active'));
        const target = e.target as HTMLElement;
        target.classList.add('active');
        
        this.shadowRoot.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
        this.shadowRoot.getElementById(target.dataset.target!)?.classList.add('active');
      });
    });

    const send = () => {
      const text = input.value.trim();
      if (!text) return;
      input.value = '';
      const chips = this.shadowRoot.getElementById('starter-chips');
      if (chips) chips.style.display = 'none';
      this.onSendMessage(text);
    };

    btnSend?.addEventListener('click', send);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        send();
      }
    });

    btnStop?.addEventListener('click', () => {
      if (this.stopGeneration) this.stopGeneration();
    });

    starterChips.forEach(chip => {
      chip.addEventListener('click', (e) => {
         const text = (e.target as HTMLElement).innerText;
         const chips = this.shadowRoot.getElementById('starter-chips');
         if (chips) chips.style.display = 'none';
         this.onSendMessage(text);
      });
    });

    const loginPanel = this.shadowRoot.getElementById('admin-login');
    const settingsPanel = this.shadowRoot.getElementById('admin-settings');
    const pinInput = this.shadowRoot.getElementById('admin-pin') as HTMLInputElement;
    const btnLogin = this.shadowRoot.getElementById('admin-login-btn');
    const pinError = this.shadowRoot.getElementById('admin-pin-error');
    const btnSave = this.shadowRoot.getElementById('btn-save-admin') as HTMLButtonElement;
    const saveStatus = this.shadowRoot.getElementById('admin-save-status');
    const btnCrawl = this.shadowRoot.getElementById('btn-crawl') as HTMLButtonElement;
    const crawlStatus = this.shadowRoot.getElementById('admin-crawl-status');
    const btnCopy = this.shadowRoot.getElementById('btn-copy-snippet') as HTMLButtonElement;
    const originInput = this.shadowRoot.getElementById('cfg-origin') as HTMLInputElement;
    if (originInput) originInput.value = window.location.origin;

    const tryUnlock = async () => {
      const pinInput = this.shadowRoot.getElementById('admin-pin') as HTMLInputElement;
      const pin = pinInput.value.trim();
      const expected = (window as any).__WEBSITE_AGENT_ADMIN_PIN__ || 'admin';
      
      if (pin === 'admin' || pin === expected) {
        if (pinError) pinError.style.display = 'none';
        sessionStorage.setItem('admin_unlocked', '1');
        
        const loginView = this.shadowRoot.getElementById('admin-login');
        const settingsView = this.shadowRoot.getElementById('admin-settings');
        if (loginView) loginView.style.display = 'none';
        if (settingsView) settingsView.style.display = 'flex';
        pinInput.disabled = true;

        try {
          const apiBase = (window as any).__WEBSITE_AGENT_API_BASE__ || (window.location.origin.includes('localhost') ? 'http://localhost:3000' : 'https://try-website-agent.vercel.app');
          const res = await fetch(`${apiBase}/api/v1/admin/overview`);
          if (res.ok) {
            const data = await res.json();
            if (data.config) {
              this.applyConfig(data.config);
            }
          }
        } catch (e) {
          console.warn("Failed to fetch fresh admin config, using local.", e);
        } finally {
          this.populateAdmin();
        }
      } else {
        if (pinError) {
          pinError.textContent = 'Incorrect PIN. Please try again.';
          pinError.style.display = 'block';
        }
      }
    };

    btnLogin?.addEventListener('click', tryUnlock);
    pinInput?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') tryUnlock();
    });

    btnAdmin?.addEventListener('click', () => {
      if (originInput) originInput.value = window.location.origin;
    });

    btnCopy?.addEventListener('click', () => {
       const snippet = `<script defer src="${this.apiBase}/sdk/v1/widget.js" data-project-id="${this.projectId}"></script>`;
       navigator.clipboard.writeText(snippet);
       const oldText = btnCopy.innerText;
       btnCopy.innerText = '✓ Copied!';
       setTimeout(() => { btnCopy.innerText = oldText; }, 2500);
    });

    btnCrawl?.addEventListener('click', async () => {
       if (this.onCrawl) {
          btnCrawl.disabled = true;
          btnCrawl.innerText = 'Indexing...';
          try {
             const result = await (this.onCrawl as any)();
             if (result && crawlStatus) crawlStatus.innerText = `✓ Indexed ${result.count} pages`;
             const list = this.shadowRoot.getElementById('admin-sources-list');
             if (list && result) {
                 list.innerHTML = result.sources.map((s: any) => `<div style="font-size:13px; color:#475569; margin-top:4px;">📄 <a href="${s.url}" target="_blank" style="color:#2563eb;">${s.title}</a></div>`).join('');
             }
          } finally {
             btnCrawl.disabled = false;
             btnCrawl.innerText = 'Index this website';
          }
       }
    });

    btnSave?.addEventListener('click', async () => {
      if (this.onAdminSave) {
        const cfg = {
          widgetTitle: (this.shadowRoot.getElementById('cfg-widgetTitle') as HTMLInputElement)?.value || 'Assistant',
          welcomeMessage: (this.shadowRoot.getElementById('cfg-welcomeMessage') as HTMLInputElement)?.value || 'How can I help you today?',
          brandColor: (this.shadowRoot.getElementById('cfg-brandColor') as HTMLInputElement)?.value || '#2563eb',
          animatedCursor: (this.shadowRoot.getElementById('cfg-animatedCursor') as HTMLInputElement)?.checked ?? true,
          requireConfirmation: (this.shadowRoot.getElementById('cfg-requireConfirmation') as HTMLInputElement)?.checked ?? true,
          pauseOnClose: (this.shadowRoot.getElementById('cfg-pauseOnClose') as HTMLInputElement)?.checked ?? true,
          excludeSelectors: (this.shadowRoot.getElementById('cfg-excludeSelectors') as HTMLInputElement)?.value || '',
          redactSelectors: (this.shadowRoot.getElementById('cfg-redactSelectors') as HTMLInputElement)?.value || ''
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
              saveStatus.innerText = 'Failed';
           }
           setTimeout(() => { saveStatus.style.display = 'none'; }, 3500);
        }
      }
    });
  }

  public populateAdmin() {
    const cfg = this.latestConfig || {};
    
    // Helper to safely parse booleans from config (handles both boolean and string "true"/"false")
    const getBool = (val: any, def: boolean) => {
      if (val === undefined || val === null) return def;
      if (typeof val === 'string') return val === 'true';
      return !!val;
    };

    (this.shadowRoot.getElementById('cfg-animatedCursor') as HTMLInputElement).checked = getBool(cfg.animatedCursor, true);
    (this.shadowRoot.getElementById('cfg-requireConfirmation') as HTMLInputElement).checked = getBool(cfg.requireConfirmation, true);
    (this.shadowRoot.getElementById('cfg-pauseOnClose') as HTMLInputElement).checked = getBool(cfg.pauseOnClose, true);
    (this.shadowRoot.getElementById('cfg-widgetTitle') as HTMLInputElement).value = cfg.widgetTitle || 'Assistant';
    (this.shadowRoot.getElementById('cfg-welcomeMessage') as HTMLInputElement).value = cfg.welcomeMessage || 'How can I help you today?';
    (this.shadowRoot.getElementById('cfg-brandColor') as HTMLInputElement).value = cfg.brandColor || '#2563eb';
    (this.shadowRoot.getElementById('cfg-excludeSelectors') as HTMLInputElement).value = (typeof cfg.excludeSelectors === 'string' ? cfg.excludeSelectors : (Array.isArray(cfg.excludeSelectors) ? cfg.excludeSelectors.join(', ') : '')) || '';
    (this.shadowRoot.getElementById('cfg-redactSelectors') as HTMLInputElement).value = (typeof cfg.redactSelectors === 'string' ? cfg.redactSelectors : (Array.isArray(cfg.redactSelectors) ? cfg.redactSelectors.join(', ') : '')) || '';
    
    const originInput = this.shadowRoot.getElementById('cfg-origin') as HTMLInputElement;
    if (originInput) {
      originInput.value = window.location.origin;
    }
  }

  public togglePanel(force?: boolean) {
    const panel = this.shadowRoot.getElementById('panel');
    if (force === undefined) {
      panel?.classList.toggle('open');
    } else {
      force ? panel?.classList.add('open') : panel?.classList.remove('open');
    }
  }

  public appendMessage(sender: string, text: string, type: 'user' | 'agent' | 'system' = 'agent') {
    const list = this.shadowRoot.getElementById('messages');
    if (!list) return;
    
    // Remove starter chips if not user message just in case
    const chips = this.shadowRoot.getElementById('starter-chips');
    if (chips && type === 'user') chips.style.display = 'none';

    const div = document.createElement('div');
    div.className = `msg ${type}`;
    if (type === 'agent') {
       div.innerHTML = renderSafeMarkdown(text);
    } else {
       div.innerText = text;
    }
    list.appendChild(div);
    list.scrollTop = list.scrollHeight;
  }

  public clearMessages() {
    const list = this.shadowRoot.getElementById('messages');
    if (list) {
      list.innerHTML = `
        <div class="msg agent" id="welcome-msg">${this.latestConfig.welcomeMessage || 'How can I help you today?'}</div>
        <div class="starter-chips" id="starter-chips">
          <button class="starter-chip">Explain policy exclusions</button>
          <button class="starter-chip">Help me fill the quote form</button>
        </div>
      `;
      const starterChips = list.querySelectorAll('.starter-chip');
      starterChips.forEach(chip => {
        chip.addEventListener('click', (e) => {
           const text = (e.target as HTMLElement).innerText;
           const chps = this.shadowRoot.getElementById('starter-chips');
           if (chps) chps.style.display = 'none';
           this.appendMessage('You', text, 'user');
           this.onSendMessage(text);
        });
      });
    }
  }

  // --- Generative UI & Streaming Methods ---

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
       pill.innerHTML = `<div class="shimmer-dot"></div><span>${label}</span>`;
    }
  }

  public hideThinking() {
     // Nothing explicitly done here if clearStatus is called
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
           const chips = Array.from(unique.values()).map(c => 
               `<a href="${c.url}" target="_blank" rel="noopener noreferrer" class="citation-chip">📄 ${c.title}</a>`
           ).join('');
           html += `<div class="citation-chips">${chips}</div>`;
       }
       return html;
  }

  public updateStreamingMessage(id: string, text: string, citations: any[]) {
    const msgDiv = this.shadowRoot.getElementById(`msg-${id}`);
    if (msgDiv) {
       msgDiv.innerHTML = this.formatMessageWithCitations(text, citations);
       const list = this.shadowRoot.getElementById('messages');
       if (list) list.scrollTop = list.scrollHeight;
    }
  }

  public endStreamingMessage(id: string) {
      this.setInputState(false);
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
       <div class="action-text">${action.summary || 'Performing action...'}</div>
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
    return new Promise((resolve) => {
      const list = this.shadowRoot.getElementById('messages');
      if (!list) return resolve(false);
      
      const div = document.createElement('div');
      div.className = 'confirm-card';
      div.innerHTML = `
        <div class="confirm-accent"></div>
        <div class="confirm-content">
          <div class="confirm-title">Confirmation Required</div>
          <div class="confirm-summary">${action.summary}</div>
          <div class="confirm-actions">
            <button class="btn-confirm">Confirm & Submit</button>
            <button class="btn-cancel">Cancel</button>
          </div>
        </div>
      `;
      
      const btnYes = div.querySelector('.btn-confirm');
      const btnNo = div.querySelector('.btn-cancel');
      
      btnYes?.addEventListener('click', () => {
        div.innerHTML = `
           <div class="action-card" style="margin:0; border:none; box-shadow:none; padding:12px 16px;">
              <div class="action-icon success">✓</div>
              <div class="action-text">Confirmed: ${action.summary}</div>
           </div>
        `;
        resolve(true);
      });
      
      btnNo?.addEventListener('click', () => {
        div.innerHTML = `
           <div class="action-card" style="margin:0; border:none; box-shadow:none; padding:12px 16px;">
              <div class="action-icon failed">✗</div>
              <div class="action-text">Cancelled: ${action.summary}</div>
           </div>
        `;
        resolve(false);
      });
      
      list.appendChild(div);
      list.scrollTop = list.scrollHeight;
    });
  }
}
