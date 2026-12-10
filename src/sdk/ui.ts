import { ActionProposal, AssistantMode } from '../shared/contracts';

function renderSafeMarkdown(text: string): string {
  if (!text) return '';
  // 1. Escape HTML
  let html = text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
    
  // 2. Headings (### Heading or ## Heading)
  html = html.replace(/^(#{2,3})\s+(.*)$/gm, '<strong style="display:block; margin-top:8px; font-size:1.1em;">$2</strong>');
  
  // 3. Bold (**bold**)
  html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  
  // 4. Code (`code`)
  html = html.replace(/`([^`]+)`/g, '<code style="background:rgba(0,0,0,0.05); padding:2px 4px; border-radius:4px; font-family:monospace; font-size:0.9em;">$1</code>');
  
  // 5. Links ([label](url))
  html = html.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (match, label, url) => {
    if (/^(https?:|\/)/i.test(url)) {
      return `<a href="${url}" target="_blank" rel="noopener noreferrer" style="color:#2563eb; text-decoration:underline;">${label}</a>`;
    }
    return match;
  });
  
  // 6. Bullet lists (* or -)
  html = html.replace(/^(?:[*|-])\s+(.*)$/gm, '<ul><li style="margin-left:16px;">$1</li></ul>');
  html = html.replace(/<\/ul>\n<ul>/g, '\n'); // Merge adjacent lists
  
  // 7. Line breaks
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
        
        .tabs { display: flex; border-bottom: 1px solid #e5e7eb; background: #f8fafc; flex-shrink: 0; }
        .tab-btn { flex: 1; padding: 10px; border: none; background: none; cursor: pointer; font-weight: bold; color: #64748b; }
        .tab-btn.active { color: var(--brand-color, #2563eb); border-bottom: 2px solid var(--brand-color, #2563eb); }
        
        .tab-content { display: none; flex: 1; overflow: hidden; flex-direction: column; min-height: 0; }
        .tab-content.active { display: flex; }
        
        .messages { flex: 1; padding: 16px; display: flex; flex-direction: column; gap: 12px; overflow-y: auto; min-height: 0; }
        .msg { padding: 10px 14px; border-radius: 8px; max-width: 85%; font-size: 14px; line-height: 1.4; word-wrap: break-word; }
        .msg.user { background: var(--brand-color, #2563eb); color: white; align-self: flex-end; }
        .msg.agent { background: #f1f5f9; color: #0f172a; align-self: flex-start; }
        .msg.system { background: #fef3c7; color: #92400e; align-self: center; font-size: 12px; text-align: center; }
        
        .input-area { padding: 16px; border-top: 1px solid #e5e7eb; display: flex; gap: 8px; flex-shrink: 0; }
        input[type="text"], input[type="password"], input[type="color"] { flex: 1; padding: 10px; border: 1px solid #cbd5e1; border-radius: 6px; outline: none; }
        #chat-input { resize: none; height: 38px; line-height: 20px; padding: 8px 12px; font-family: inherit; font-size: 14px; border-radius: 8px; border: 1px solid #cbd5e1; flex: 1; outline: none; }
        #chat-input:focus { border-color: var(--brand-color, #2563eb); box-shadow: 0 0 0 2px rgba(37,99,235,0.2); }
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
            <textarea id="chat-input" rows="1" placeholder="Type a message..." autocomplete="off" autocorrect="off" autocapitalize="sentences" spellcheck="true" data-1p-ignore data-lpignore="true" data-form-type="other" aria-label="Chat input"></textarea>
            <button id="send-btn" class="primary">Send</button>
          </div>
        </div>
        
        <div id="admin-tab" class="tab-content">
          <div id="admin-login" style="padding:16px;">
            <p>Enter owner PIN (default: admin)</p>
            <input type="password" id="admin-pin" placeholder="PIN" autocomplete="one-time-code" data-1p-ignore data-lpignore="true" />
            <div id="admin-pin-error" role="alert" style="display:none; color:#dc2626; font-size:12px; margin-top:4px;"></div>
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
                <div id="admin-crawl-status" style="display: none; font-size: 12px; margin-top: 8px;"></div>
                <div id="admin-crawl-list" style="font-size: 12px; margin-top: 4px; color: #475569;"></div>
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

    const loginAdmin = () => {
      const pin = (this.shadowRoot.getElementById('admin-pin') as HTMLInputElement).value;
      const errorDiv = this.shadowRoot.getElementById('admin-pin-error') as HTMLElement;
      if (pin === 'admin' || pin === process.env.ADMIN_PASSCODE) {
        sessionStorage.setItem('admin_unlocked', '1');
        this.shadowRoot.getElementById('admin-login')!.style.display = 'none';
        const adminPinEl = this.shadowRoot.getElementById('admin-pin');
        if (adminPinEl) adminPinEl.remove();
        this.shadowRoot.getElementById('admin-settings')!.style.display = 'flex';
        this.populateAdmin();
        if (errorDiv) errorDiv.style.display = 'none';
      } else {
        if (errorDiv) {
          errorDiv.innerText = "Incorrect PIN. Please try again.";
          errorDiv.style.display = 'block';
        }
        this.shadowRoot.getElementById('admin-pin')?.focus();
      }
    };
    this.shadowRoot.getElementById('admin-login-btn')?.addEventListener('click', loginAdmin);
    this.shadowRoot.getElementById('admin-pin')?.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') loginAdmin();
    });
    this.shadowRoot.getElementById('admin-pin')?.addEventListener('input', () => {
      const errorDiv = this.shadowRoot.getElementById('admin-pin-error') as HTMLElement;
      if (errorDiv) errorDiv.style.display = 'none';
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
       const btn = this.shadowRoot.getElementById('btn-save-admin') as HTMLButtonElement;
       const status = this.shadowRoot.getElementById('admin-save-status') as HTMLElement;
       btn.disabled = true;
       btn.innerText = 'Saving...';
       status.style.display = 'none';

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
       
       let success = true;
       if (this.onAdminSave) {
         try {
           success = await this.onAdminSave(cfg);
         } catch (e) {
           success = false;
         }
       }
       
       btn.disabled = false;
       btn.innerText = 'Save Settings';
       status.style.display = 'inline-block';
       
       if (success) {
         this.applyConfig(cfg);
         status.style.color = '#15803d';
         status.innerText = '✓ Settings saved';
         setTimeout(() => { status.style.display = 'none'; }, 3500);
       } else {
         status.style.color = '#dc2626';
         status.innerText = 'Failed to save settings';
       }
    });

    this.shadowRoot.getElementById('btn-copy-snippet')?.addEventListener('click', () => {
       const wAgent = (window as any).WebsiteAgent;
       const apiBase = wAgent && wAgent.apiBase ? wAgent.apiBase : window.location.origin;
       const projectId = wAgent && wAgent.projectId ? wAgent.projectId : 'site_demo';
       const script = `<script defer src="${apiBase}/sdk/v1/widget.js" data-project-id="${projectId}"></script>`;
       navigator.clipboard.writeText(script).catch(() => {});
       const btn = this.shadowRoot.getElementById('btn-copy-snippet') as HTMLButtonElement;
       const oldText = btn.innerText;
       btn.innerText = '✓ Copied!';
       setTimeout(() => { btn.innerText = oldText; }, 2500);
    });

    this.shadowRoot.getElementById('btn-crawl')?.addEventListener('click', async () => {
       const btn = this.shadowRoot.getElementById('btn-crawl') as HTMLButtonElement;
       btn.disabled = true;
       btn.innerText = 'Indexing...';
       
       if (this.onCrawl) {
         try {
           await this.onCrawl();
         } catch (e) {}
       }
       
       btn.disabled = false;
       btn.innerText = 'Index this website';
       
       const statusBadge = this.shadowRoot.getElementById('admin-crawl-status');
       if (statusBadge && (window as any).__lastCrawlCount !== undefined) {
         const count = (window as any).__lastCrawlCount;
         statusBadge.style.color = '#15803d';
         statusBadge.innerText = `✓ Indexed ${count} pages`;
         statusBadge.style.display = 'inline-block';
         
         const list = this.shadowRoot.getElementById('admin-crawl-list');
         if (list && (window as any).__lastCrawlSources) {
           list.innerHTML = ((window as any).__lastCrawlSources as any[])
             .slice(0, 5)
             .map(s => `<div style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">• <a href="${s.url}" target="_blank" style="color:inherit;text-decoration:none;">${s.title || s.url}</a></div>`)
             .join('');
           if (((window as any).__lastCrawlSources).length > 5) {
             list.innerHTML += `<div>+ ${((window as any).__lastCrawlSources).length - 5} more</div>`;
           }
         }
       } else if (statusBadge) {
         statusBadge.style.color = '#15803d';
         statusBadge.innerText = `✓ Indexing completed`;
         statusBadge.style.display = 'inline-block';
       }
    });

    const send = () => {
      const input = this.shadowRoot.getElementById('chat-input') as HTMLTextAreaElement;
      const text = input.value.trim();
      if (text) {
        this.appendMessage('You', text, 'user');
        input.value = '';
        this.onSendMessage(text);
      }
    };

    this.shadowRoot.getElementById('send-btn')?.addEventListener('click', send);
    this.shadowRoot.getElementById('chat-input')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        send();
      }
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
    if (type === 'agent' && text.includes('msg-body')) {
       // text already contains HTML from citations logic. The actual message needs safe markdown.
       const match = text.match(/<div class="msg-body">([\s\S]*?)<\/div>(.*)/);
       if (match) {
          div.innerHTML = `<div class="msg-body">${renderSafeMarkdown(match[1])}</div>${match[2]}`;
       } else {
          div.innerHTML = renderSafeMarkdown(text);
       }
    } else if (type === 'agent') {
       div.innerHTML = renderSafeMarkdown(text);
    } else {
       div.innerText = text;
    }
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
