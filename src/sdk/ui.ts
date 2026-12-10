import { ActionProposal, AssistantMode } from '../shared/contracts';

export class WidgetUI {
  private shadowRoot: ShadowRoot;
  private container: HTMLElement;
  private onSendMessage: (msg: string) => void;
  private onModeChange: (mode: AssistantMode) => void;
  public mode: AssistantMode = 'auto';
  public onAdminSave: ((config: any) => void) | null = null;
  public onCrawl: (() => void) | null = null;
  public latestConfig: any = {};
  
  constructor(onSendMessage: (msg: string) => void, onModeChange: (mode: AssistantMode) => void) {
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
        * { box-sizing: border-box; font-family: sans-serif; }
        #bubble {
          position: fixed; bottom: 20px; right: 20px;
          width: 60px; height: 60px; border-radius: 30px;
          background: var(--brand-color, #2563eb); color: white;
          display: flex; align-items: center; justify-content: center;
          cursor: pointer; box-shadow: 0 4px 6px rgba(0,0,0,0.1);
          z-index: 999999;
          transition: transform 0.2s;
        }
        #bubble:hover { transform: scale(1.05); }
        
        #panel {
          display: none; position: fixed; bottom: 90px; right: 20px;
          width: 380px; max-width: calc(100vw - 40px); height: 600px; max-height: calc(100vh - 120px);
          background: white; border-radius: 12px;
          box-shadow: 0 10px 25px rgba(0,0,0,0.2);
          z-index: 999999; flex-direction: column;
          border: 1px solid #e5e7eb; overflow: hidden;
        }
        #panel.open { display: flex; }
        
        .header {
          padding: 16px; background: #f8fafc; border-bottom: 1px solid #e5e7eb;
          display: flex; flex-direction: column; gap: 12px;
        }
        .header-top { display: flex; justify-content: space-between; align-items: center; }
        .mode-selector { display: flex; gap: 4px; background: #e2e8f0; padding: 4px; border-radius: 6px; }
        .mode-btn { 
          padding: 4px 12px; border: none; background: transparent; 
          border-radius: 4px; cursor: pointer; font-size: 13px; font-weight: 500; color: #475569;
        }
        .mode-btn.active { background: white; box-shadow: 0 1px 2px rgba(0,0,0,0.1); color: #0f172a; }
        
        .tabs { display: flex; border-bottom: 1px solid #e5e7eb; background: #f8fafc; }
        .tab-btn { flex: 1; padding: 10px; border: none; background: none; cursor: pointer; font-weight: bold; color: #64748b; }
        .tab-btn.active { color: var(--brand-color, #2563eb); border-bottom: 2px solid var(--brand-color, #2563eb); }
        
        .tab-content { display: none; flex: 1; overflow-y: auto; flex-direction: column; }
        .tab-content.active { display: flex; }
        
        .messages { flex: 1; padding: 16px; display: flex; flex-direction: column; gap: 12px; }
        .msg { padding: 10px 14px; border-radius: 8px; max-width: 85%; font-size: 14px; line-height: 1.4; }
        .msg.user { background: var(--brand-color, #2563eb); color: white; align-self: flex-end; }
        .msg.agent { background: #f1f5f9; color: #0f172a; align-self: flex-start; }
        .msg.system { background: #fef3c7; color: #92400e; align-self: center; font-size: 12px; text-align: center; }
        
        .input-area { padding: 16px; border-top: 1px solid #e5e7eb; display: flex; gap: 8px; }
        input[type="text"], input[type="password"], input[type="color"] { flex: 1; padding: 10px; border: 1px solid #cbd5e1; border-radius: 6px; outline: none; }
        input:focus { border-color: var(--brand-color, #2563eb); box-shadow: 0 0 0 2px rgba(37,99,235,0.2); }
        button.primary { padding: 10px 16px; background: var(--brand-color, #2563eb); color: white; border: none; border-radius: 6px; cursor: pointer; font-weight: 500; }
        
        .admin-panel { padding: 16px; display: flex; flex-direction: column; gap: 12px; font-size: 13px; }
        .admin-section { border: 1px solid #e5e7eb; padding: 12px; border-radius: 6px; }
        .admin-section h3 { margin: 0 0 8px 0; font-size: 14px; }
        .form-row { display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; }
        .form-col { display: flex; flex-direction: column; margin-bottom: 8px; }
        
        @media (max-width: 480px) {
          #panel { width: 100vw; height: 100vh; max-width: 100vw; max-height: 100vh; bottom: 0; right: 0; border-radius: 0; }
          #bubble { display: none; }
        }
      </style>
      
      <div id="panel">
        <div class="header">
          <div class="header-top">
            <strong id="widget-title">Assistant</strong>
            <div style="display: flex; gap: 4px; align-items: center;">
              <button id="reset-btn" title="Start a new conversation" aria-label="New conversation" style="border:none;background:#e2e8f0;border-radius:12px;padding:2px 8px;cursor:pointer;font-size:12px;font-weight:600;color:#475569;">New</button>
              <button id="admin-toggle-btn" title="Settings" style="border:none;background:transparent;cursor:pointer;font-size:18px;">⚙</button>
              <button id="close-btn" title="Close" style="border:none;background:transparent;cursor:pointer;font-size:18px;">&times;</button>
            </div>
          </div>
        </div>
        
        <div class="tabs" id="tabs" style="display:none;">
          <button class="tab-btn active" data-target="chat-tab">Chat</button>
          <button class="tab-btn" data-target="admin-tab">Admin</button>
        </div>

        <div id="chat-tab" class="tab-content active" style="display: flex;">
          <div class="messages" id="messages">
            <div class="msg agent" id="welcome-msg">How can I help you today?</div>
          </div>
          <div class="input-area">
            <input id="chat-input" type="text" placeholder="Type a message..." aria-label="Chat input" />
            <button id="send-btn" class="primary">Send</button>
          </div>
        </div>
        
        <div id="admin-tab" class="tab-content">
          <div id="admin-login" style="padding:16px;">
            <p>Enter owner PIN (default: admin)</p>
            <input type="password" id="admin-pin" placeholder="PIN" />
            <button id="admin-login-btn" class="primary" style="margin-top:8px;">Unlock</button>
          </div>
          <div id="admin-settings" class="admin-panel" style="display:none;">
             <div class="admin-section">
                <h3>Status</h3>
                <p>Model: Google Gemini Interactions API (gemini-4-hydrogen)</p>
             </div>
             <div class="admin-section">
                <h3>Behavior & Cursor</h3>
                <div class="form-row">
                  <label>Animated Cursor</label>
                  <input type="checkbox" id="cfg-animatedCursor" />
                </div>
                <div class="form-row">
                  <label>Require Confirmation</label>
                  <input type="checkbox" id="cfg-requireConfirmation" />
                </div>
                <div class="form-row">
                  <label>Pause on Close</label>
                  <input type="checkbox" id="cfg-pauseOnClose" />
                </div>
             </div>
             <div class="admin-section">
                <h3>Branding</h3>
                <div class="form-col">
                  <label>Widget Title</label>
                  <input type="text" id="cfg-widgetTitle" />
                </div>
                <div class="form-col">
                  <label>Welcome Message</label>
                  <input type="text" id="cfg-welcomeMessage" />
                </div>
                <div class="form-row">
                  <label>Brand Color</label>
                  <input type="color" id="cfg-brandColor" />
                </div>
             </div>
             <div class="admin-section">
                <h3>Rules</h3>
                <div class="form-col">
                  <label>Exclude Selectors (comma separated)</label>
                  <input type="text" id="cfg-excludeSelectors" />
                </div>
                <div class="form-col">
                  <label>Redact Value Selectors (comma separated)</label>
                  <input type="text" id="cfg-redactSelectors" />
                </div>
             </div>
             <div class="admin-section">
                <h3>Knowledge Base</h3>
                <button id="btn-crawl" class="primary">Index this website</button>
             </div>
             <div class="admin-section">
                <h3>Embed Snippet</h3>
                <button id="btn-copy-snippet" class="primary">Copy Script Tag</button>
             </div>
             <div style="display: flex; align-items: center; gap: 8px; margin-top: 8px;">
               <button id="btn-save-admin" class="primary" style="flex: 1;">Save Settings</button>
               <span id="admin-save-status" style="display: none; font-size: 12px; font-weight: 600;"></span>
             </div>
          </div>
        </div>
      </div>
      <div id="bubble" aria-label="Open Agent">Agent</div>
    `;

    this.shadowRoot.getElementById('bubble')?.addEventListener('click', () => this.togglePanel());
    this.shadowRoot.getElementById('close-btn')?.addEventListener('click', () => this.togglePanel(false));
    
    this.shadowRoot.getElementById('admin-toggle-btn')?.addEventListener('click', () => {
       const tabs = this.shadowRoot.getElementById('tabs');
       if (tabs?.style.display === 'none') {
         tabs.style.display = 'flex';
       } else {
         tabs!.style.display = 'none';
       }
    });

    this.shadowRoot.querySelectorAll('.tab-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
         const target = (e.target as HTMLElement).getAttribute('data-target');
         this.shadowRoot.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
         (e.target as HTMLElement).classList.add('active');
         
         this.shadowRoot.querySelectorAll('.tab-content').forEach(tc => (tc as HTMLElement).style.display = 'none');
         this.shadowRoot.getElementById(target!)!.style.display = 'flex';
      });
    });

    this.shadowRoot.getElementById('admin-login-btn')?.addEventListener('click', () => {
      const pin = (this.shadowRoot.getElementById('admin-pin') as HTMLInputElement).value;
      if (pin === 'admin' || pin === process.env.ADMIN_PASSCODE) {
        sessionStorage.setItem('admin_unlocked', '1');
        this.shadowRoot.getElementById('admin-login')!.style.display = 'none';
        this.shadowRoot.getElementById('admin-settings')!.style.display = 'flex';
        this.populateAdmin();
      }
    });

    if (sessionStorage.getItem('admin_unlocked') === '1') {
       this.shadowRoot.getElementById('admin-login')!.style.display = 'none';
       this.shadowRoot.getElementById('admin-settings')!.style.display = 'flex';
       this.populateAdmin();
    }
    
    this.shadowRoot.getElementById('reset-btn')?.addEventListener('click', () => {
       const wAgent = (window as any).WebsiteAgent;
       if (wAgent) {
         wAgent.resetPrivateSession();
         const chatTabBtn = this.shadowRoot.querySelector('.tab-btn[data-target="chat-tab"]') as HTMLElement;
         if (chatTabBtn) chatTabBtn.click();
       }
    });
    
    this.shadowRoot.getElementById('btn-save-admin')?.addEventListener('click', async () => {
       const cfg = {
         animatedCursor: (this.shadowRoot.getElementById('cfg-animatedCursor') as HTMLInputElement).checked,
         requireConfirmation: (this.shadowRoot.getElementById('cfg-requireConfirmation') as HTMLInputElement).checked,
         pauseOnClose: (this.shadowRoot.getElementById('cfg-pauseOnClose') as HTMLInputElement).checked,
         widgetTitle: (this.shadowRoot.getElementById('cfg-widgetTitle') as HTMLInputElement).value,
         welcomeMessage: (this.shadowRoot.getElementById('cfg-welcomeMessage') as HTMLInputElement).value,
         brandColor: (this.shadowRoot.getElementById('cfg-brandColor') as HTMLInputElement).value,
         excludeSelectors: (this.shadowRoot.getElementById('cfg-excludeSelectors') as HTMLInputElement).value,
         redactSelectors: (this.shadowRoot.getElementById('cfg-redactSelectors') as HTMLInputElement).value,
       };
       this.applyConfig(cfg);
       if (this.onAdminSave) this.onAdminSave(cfg);
    });

    this.shadowRoot.getElementById('btn-copy-snippet')?.addEventListener('click', () => {
       const script = `<script defer src="${window.location.origin}/sdk/v1/widget.js" data-project-id="site_demo"></script>`;
       navigator.clipboard.writeText(script);
       alert('Snippet copied to clipboard');
    });

    this.shadowRoot.getElementById('btn-crawl')?.addEventListener('click', () => {
       if (this.onCrawl) this.onCrawl();
       alert('Crawl started');
    });

    const send = () => {
      const input = this.shadowRoot.getElementById('chat-input') as HTMLInputElement;
      const text = input.value.trim();
      if (text) {
        this.appendMessage('You', text, 'user');
        input.value = '';
        this.onSendMessage(text);
      }
    };

    this.shadowRoot.getElementById('send-btn')?.addEventListener('click', send);
    this.shadowRoot.getElementById('chat-input')?.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') send();
    });

    document.addEventListener('keydown', (e) => {
      if (e.shiftKey && (e.ctrlKey || e.metaKey) && e.key === 'A') {
         this.shadowRoot.getElementById('admin-toggle-btn')?.click();
      }
    });
    if (new URLSearchParams(window.location.search).get('agent-admin') === '1') {
       this.shadowRoot.getElementById('admin-toggle-btn')?.click();
    }
  }

  public applyConfig(cfg: any) {
    if (!cfg) return;
    this.latestConfig = { ...this.latestConfig, ...cfg };
    if (cfg.brandColor) {
      this.container.style.setProperty('--brand-color', cfg.brandColor);
    }
    if (cfg.widgetTitle) {
      const t = this.shadowRoot.getElementById('widget-title');
      if (t) t.innerText = cfg.widgetTitle;
    }
    if (cfg.welcomeMessage) {
      const w = this.shadowRoot.getElementById('welcome-msg');
      if (w && w.innerText.startsWith('How can I help')) {
         w.innerText = cfg.welcomeMessage;
      }
    }
  }

  public populateAdmin() {
    const cfg = this.latestConfig;
    (this.shadowRoot.getElementById('cfg-animatedCursor') as HTMLInputElement).checked = cfg.animatedCursor !== false;
    (this.shadowRoot.getElementById('cfg-requireConfirmation') as HTMLInputElement).checked = cfg.requireConfirmation !== false;
    (this.shadowRoot.getElementById('cfg-pauseOnClose') as HTMLInputElement).checked = cfg.pauseOnClose !== false;
    (this.shadowRoot.getElementById('cfg-widgetTitle') as HTMLInputElement).value = cfg.widgetTitle || 'Assistant';
    (this.shadowRoot.getElementById('cfg-welcomeMessage') as HTMLInputElement).value = cfg.welcomeMessage || 'How can I help you today?';
    (this.shadowRoot.getElementById('cfg-brandColor') as HTMLInputElement).value = cfg.brandColor || '#2563eb';
    (this.shadowRoot.getElementById('cfg-excludeSelectors') as HTMLInputElement).value = cfg.excludeSelectors || '';
    (this.shadowRoot.getElementById('cfg-redactSelectors') as HTMLInputElement).value = cfg.redactSelectors || '';
  }

  public clearMessages() {
    const list = this.shadowRoot.getElementById('messages');
    if (list) list.innerHTML = `<div class="msg agent" id="welcome-msg">${this.latestConfig.welcomeMessage || 'How can I help you today?'}</div>`;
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
    const div = document.createElement('div');
    div.className = `msg ${type}`;
    div.innerHTML = text; 
    list.appendChild(div);
    list.scrollTop = list.scrollHeight;
  }

  public requestConfirmation(action: ActionProposal): Promise<boolean> {
    return new Promise((resolve) => {
      const list = this.shadowRoot.getElementById('messages');
      if (!list) return resolve(false);
      
      const div = document.createElement('div');
      div.className = 'confirm-card';
      div.innerHTML = `
        <div style="background: white; border: 1px solid #e5e7eb; border-radius: 8px; padding: 12px; margin-top: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.05);">
          <strong>Confirmation Required</strong>
          <p style="margin:8px 0;font-size:14px;color:#475569;">${action.summary}</p>
          <div style="display: flex; gap: 8px; margin-top: 12px;">
            <button class="btn-yes" style="flex: 1; padding: 8px; border-radius: 4px; cursor: pointer; border: none; font-weight: 500; background: #10b981; color: white;">Confirm</button>
            <button class="btn-no" style="flex: 1; padding: 8px; border-radius: 4px; cursor: pointer; border: none; font-weight: 500; background: #ef4444; color: white;">Cancel</button>
          </div>
        </div>
      `;
      
      const btnYes = div.querySelector('.btn-yes');
      const btnNo = div.querySelector('.btn-no');
      
      btnYes?.addEventListener('click', () => {
        div.innerHTML = `<span style="color:#10b981">✓ Confirmed</span>`;
        resolve(true);
      });
      
      btnNo?.addEventListener('click', () => {
        div.innerHTML = `<span style="color:#ef4444">✗ Cancelled</span>`;
        resolve(false);
      });
      
      list.appendChild(div);
      list.scrollTop = list.scrollHeight;
    });
  }
}
