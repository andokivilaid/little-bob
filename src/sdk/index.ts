import { WidgetUI } from './ui';
import { collectSnapshot, resetNavigation, setConfig } from './collector';
import { executeAction, setCursor } from './executor';
import { AssistantCursor } from './cursor';
import { AssistantMode } from '../shared/contracts';

if ((window as any).__WEBSITE_AGENT_MOUNTED__) {
  console.warn("Website Agent already mounted.");
} else {
  (window as any).__WEBSITE_AGENT_MOUNTED__ = true;

  class WebsiteAgentSDK {
    public ui: WidgetUI;
    private projectId: string | null;
    private sessionId: string | null = null;
    private debounceTimer: any = null;
    private apiBase: string;
    private cursor: AssistantCursor;
    public config: any = {};

    constructor() {
      const script = document.currentScript as HTMLScriptElement;
      this.projectId = script?.getAttribute('data-project-id') || 'default_project';
      
      const scriptSrc = script?.src;
      this.apiBase = script?.getAttribute('data-api-base') || (scriptSrc ? new URL(scriptSrc).origin : window.location.origin);
      
      this.sessionId = sessionStorage.getItem('agent_session_id');

      this.cursor = new AssistantCursor();
      setCursor(this.cursor);

      this.ui = new WidgetUI(
        (msg) => this.handleSendMessage(msg),
        (mode) => this.handleModeChange(mode)
      );

      this.ui.onAdminSave = async (cfg) => {
        this.config = { ...this.config, ...cfg };
        setConfig(this.config);
        this.cursor.setEnabled(this.config.animatedCursor !== false);
        try {
          const res = await fetch(`${this.apiBase}/api/v1/admin/overview`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(cfg)
          });
          return res.ok;
        } catch (e) {
          console.error("Admin save failed", e);
          return false;
        }
      };

      this.ui.onCrawl = async () => {
         try {
           const res = await fetch(`${this.apiBase}/api/v1/admin/crawl-jobs`, {
             method: 'POST',
             headers: { 'Content-Type': 'application/json' },
             body: JSON.stringify({ url: window.location.href, projectId: this.projectId })
           });
           
           if (res.ok) {
             const overviewRes = await fetch(`${this.apiBase}/api/v1/admin/overview`);
             const data = await overviewRes.json();
             (window as any).__lastCrawlCount = data.sources?.length || 0;
             (window as any).__lastCrawlSources = data.sources || [];
           }
         } catch (e) {
           console.error("Crawl request failed", e);
         }
      };

      this.setupObservers();
      this.initSession();
    }

    private setupObservers() {
      const observer = new MutationObserver(() => {
        clearTimeout(this.debounceTimer);
        this.debounceTimer = setTimeout(() => {
          // Passive updates
        }, 1000);
      });
      observer.observe(document.body, { childList: true, subtree: true, attributes: true });

      const handleNav = () => {
        resetNavigation();
        setTimeout(() => this.resumePendingTask(), 100);
      };

      window.addEventListener('popstate', handleNav);
      window.addEventListener('hashchange', handleNav);
      
      const pushState = history.pushState;
      history.pushState = function(...args) {
        pushState.apply(this, args);
        handleNav();
      };
      const replaceState = history.replaceState;
      history.replaceState = function(...args) {
        replaceState.apply(this, args);
        handleNav();
      };
    }

    private async initSession() {
      try {
        const res = await fetch(`${this.apiBase}/api/v1/sessions`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ projectId: this.projectId, sessionId: this.sessionId })
        });
        const data = await res.json();
        this.sessionId = data.sessionId;
        sessionStorage.setItem('agent_session_id', this.sessionId!);

        if (data.config) {
          this.config = data.config;
          this.ui.applyConfig(data.config);
          this.ui.populateAdmin();
          setConfig(data.config);
          this.cursor.setEnabled(data.config.animatedCursor !== false);
        }

        // Restore UI state
        if (sessionStorage.getItem('agent_panel_open') === 'true') {
          this.open();
        }

        const msgs = JSON.parse(sessionStorage.getItem('agent_messages') || '[]');
        msgs.forEach((m: any) => this.ui.appendMessage(m.sender, m.text, m.type));
        
        setTimeout(() => this.resumePendingTask(), 100);

      } catch (err) {
        console.error("Agent init failed", err);
      }
    }

    private persistMessage(sender: string, text: string, type: 'user' | 'agent' | 'system') {
      const msgs = JSON.parse(sessionStorage.getItem('agent_messages') || '[]');
      msgs.push({ sender, text, type });
      sessionStorage.setItem('agent_messages', JSON.stringify(msgs));
    }

    public open() { 
      sessionStorage.setItem('agent_panel_open', 'true');
      this.ui.togglePanel(true); 
    }

    public close() { 
      sessionStorage.setItem('agent_panel_open', 'false');
      this.ui.togglePanel(false); 
      if (this.config.pauseOnClose !== false) {
         this.cursor.hide();
      }
    }

    public setMode(mode: AssistantMode) { this.ui.mode = mode; }
    
    public setIdentityEpoch(epoch: number) {
      sessionStorage.setItem('agent_identity_epoch', epoch.toString());
      this.resetPrivateSession();
    }
    
    public resetPrivateSession() {
      sessionStorage.removeItem('agent_session_id');
      sessionStorage.removeItem('agent_messages');
      sessionStorage.removeItem('agent_pending_task');
      this.sessionId = null;
      this.ui.clearMessages(); 
      this.initSession();
      this.ui.appendMessage('System', 'Private session reset.', 'system');
    }

    public getSnapshot() {
      return collectSnapshot();
    }

    public sendMessage(text: string) {
      this.open();
      this.ui.appendMessage('You', text, 'user');
      this.persistMessage('You', text, 'user');
      this.handleSendMessage(text);
    }

    private async handleModeChange(mode: AssistantMode) {
      // mode is updated
    }

    private async resumePendingTask() {
      const pendingTask = sessionStorage.getItem('agent_pending_task');
      if (pendingTask && pendingTask !== 'null') {
        const msg = pendingTask;
        sessionStorage.removeItem('agent_pending_task');
        await this.handleSendMessage(msg, true);
      }
    }

    private async handleSendMessage(message: string, isResume = false) {
      if (!this.sessionId) await this.initSession();
      if (!isResume) sessionStorage.setItem('agent_pending_task', message);

      try {
        const snapshot = collectSnapshot();
        const res = await fetch(`${this.apiBase}/api/v1/messages`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            sessionId: this.sessionId,
            message,
            mode: this.ui.mode,
            snapshot
          })
        });
        
        const data = await res.json();
        await this.processEvents(data.events, message);
      } catch (err) {
        this.ui.appendMessage('System', 'Failed to reach agent service.', 'system');
      }
    }

    private async processEvents(events: any[], originalMessage: string) {
      if (!events || !events.length) return;
      
      // Process messages first
      const msgEvent = events.find(e => e.type === 'message');
      const citations = events.filter(e => e.type === 'citation');
      
      if (msgEvent || citations.length > 0) {
         let citationsHtml = '';
         if (citations.length > 0) {
             const uniqueCitations = new Map();
             for (const c of citations) {
                 // Remove trailing slash for deduplication
                 let url = c.payload.url.replace(/\/$/, '');
                 if (!uniqueCitations.has(url)) {
                     uniqueCitations.set(url, c.payload);
                 }
             }
             const chips = Array.from(uniqueCitations.values()).map(c => `<a href="${c.url}" target="_blank" rel="noopener noreferrer" style="display:inline-block; margin-right:4px; margin-top:4px; padding:2px 8px; font-size:11px; background:rgba(37,99,235,0.1); color:#2563eb; border-radius:12px; text-decoration:none;">${c.title}</a>`).join('');
             citationsHtml = `<div style="margin-top: 8px; padding-top: 8px; border-top: 1px solid rgba(0,0,0,0.05);">Sources: ${chips}</div>`;
         }
         
         const msgText = msgEvent ? msgEvent.payload.text : '';
         const fullHtml = `<div class="msg-body">${msgText}</div>${citationsHtml}`;
         this.ui.appendMessage('Agent', fullHtml, 'agent');
         this.persistMessage('Agent', fullHtml, 'agent');
      }

      for (const ev of events) {
        if (ev.type === 'action_proposal') {
          if (this.config.requireConfirmation !== false) {
              ev.payload.requiresConfirmation = true;
          } else {
              ev.payload.requiresConfirmation = false;
          }
          const result = await executeAction(ev.payload, async (a) => await this.ui.requestConfirmation(a));
          
          if (ev.payload.type === 'navigate') {
             sessionStorage.setItem('agent_pending_task', originalMessage);
          }

          const res = await fetch(`${this.apiBase}/api/v1/action-results`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ sessionId: this.sessionId, result, originalMessage })
          });
          const followUp = await res.json();
          if (followUp.events) {
            await this.processEvents(followUp.events, originalMessage);
          }
        } else if (ev.type === 'task_completion') {
           sessionStorage.removeItem('agent_pending_task');
        }
      }
      
      if (!events.some(e => e.type === 'action_proposal' && e.payload.type === 'navigate')) {
          sessionStorage.removeItem('agent_pending_task');
      }
    }
  }

  (window as any).WebsiteAgent = new WebsiteAgentSDK();
}
