import { ActionProposal, AssistantMode } from '../shared/contracts';

export class WidgetUI {
  private shadowRoot: ShadowRoot;
  private container: HTMLElement;
  private onSendMessage: (msg: string) => void;
  private onModeChange: (mode: AssistantMode) => void;
  public mode: AssistantMode = 'assist';
  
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
          background: #2563eb; color: white;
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
        
        .messages { flex: 1; overflow-y: auto; padding: 16px; display: flex; flex-direction: column; gap: 12px; }
        .msg { padding: 10px 14px; border-radius: 8px; max-width: 85%; font-size: 14px; line-height: 1.4; }
        .msg.user { background: #2563eb; color: white; align-self: flex-end; }
        .msg.agent { background: #f1f5f9; color: #0f172a; align-self: flex-start; }
        .msg.system { background: #fef3c7; color: #92400e; align-self: center; font-size: 12px; text-align: center; }
        
        .input-area { padding: 16px; border-top: 1px solid #e5e7eb; display: flex; gap: 8px; }
        input { flex: 1; padding: 10px; border: 1px solid #cbd5e1; border-radius: 6px; outline: none; }
        input:focus { border-color: #2563eb; box-shadow: 0 0 0 2px rgba(37,99,235,0.2); }
        button.primary { padding: 10px 16px; background: #2563eb; color: white; border: none; border-radius: 6px; cursor: pointer; font-weight: 500; }
        button.primary:hover { background: #1d4ed8; }
        
        .confirm-card { background: white; border: 1px solid #e5e7eb; border-radius: 8px; padding: 12px; margin-top: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.05); }
        .confirm-actions { display: flex; gap: 8px; margin-top: 12px; }
        .confirm-actions button { flex: 1; padding: 8px; border-radius: 4px; cursor: pointer; border: none; font-weight: 500; }
        .btn-yes { background: #10b981; color: white; }
        .btn-no { background: #ef4444; color: white; }
        
        @media (max-width: 480px) {
          #panel { width: 100vw; height: 100vh; max-width: 100vw; max-height: 100vh; bottom: 0; right: 0; border-radius: 0; }
          #bubble { display: none; }
        }
        @media (prefers-reduced-motion) { * { transition: none !important; } }
      </style>
      
      <div id="panel">
        <div class="header">
          <div class="header-top">
            <strong>Website Agent</strong>
            <button id="close-btn" style="border:none;background:transparent;cursor:pointer;font-size:18px;">&times;</button>
          </div>
          <div class="mode-selector">
            <button class="mode-btn" data-mode="answer">Answer</button>
            <button class="mode-btn" data-mode="guide">Guide</button>
            <button class="mode-btn active" data-mode="assist">Assist</button>
          </div>
        </div>
        <div class="messages" id="messages">
          <div class="msg agent">Hello! I'm your Website Agent. I can answer questions about this site, guide you, or assist you by acting on your behalf. How can I help?</div>
        </div>
        <div class="input-area">
          <input id="chat-input" type="text" placeholder="Type a message..." aria-label="Chat input" />
          <button id="send-btn" class="primary">Send</button>
        </div>
      </div>
      <div id="bubble" aria-label="Open Agent">Agent</div>
    `;

    this.shadowRoot.getElementById('bubble')?.addEventListener('click', () => this.togglePanel());
    this.shadowRoot.getElementById('close-btn')?.addEventListener('click', () => this.togglePanel(false));
    
    this.shadowRoot.querySelectorAll('.mode-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        this.shadowRoot.querySelectorAll('.mode-btn').forEach(b => b.classList.remove('active'));
        const target = e.target as HTMLElement;
        target.classList.add('active');
        this.mode = target.dataset.mode as AssistantMode;
        this.onModeChange(this.mode);
        this.appendMessage('System', `Switched to ${this.mode} mode.`, 'system');
      });
    });

    const send = () => {
      const input = this.shadowRoot.getElementById('chat-input') as HTMLInputElement;
      const text = input.value.trim();
      if (text) {
        this.appendMessage('You', text, 'user');
        input.value = '';
        this.onSendMessage(text); // Let SDK persist it
      }
    };

    this.shadowRoot.getElementById('send-btn')?.addEventListener('click', send);
    this.shadowRoot.getElementById('chat-input')?.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') send();
    });
  }

  public clearMessages() {
    const list = this.shadowRoot.getElementById('messages');
    if (list) list.innerHTML = `<div class="msg agent">Hello! I'm your Website Agent. I can answer questions about this site, guide you, or assist you by acting on your behalf. How can I help?</div>`;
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
        <strong>Confirmation Required</strong>
        <p style="margin:8px 0;font-size:14px;color:#475569;">${action.summary}</p>
        <div class="confirm-actions">
          <button class="btn-yes">Confirm</button>
          <button class="btn-no">Cancel</button>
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
