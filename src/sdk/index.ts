import { WidgetUI } from './ui';
import { collectSnapshot, resetNavigation, setConfig, getElementById } from './collector';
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
      this.projectId = script?.getAttribute('data-project-id') || document.querySelector('script[src*="widget.js"]')?.getAttribute('data-project-id') || 'site_demo_nordic_travel';
      
      const scriptSrc = script?.src;
      this.apiBase = script?.getAttribute('data-api-base') || (scriptSrc ? new URL(scriptSrc).origin : window.location.origin);
      
      this.sessionId = sessionStorage.getItem('agent_session_id');

      this.cursor = new AssistantCursor();
      setCursor(this.cursor);

      this.ui = new WidgetUI(
        (msg) => this.sendMessage(msg),
        (mode) => this.handleModeChange(mode),
        this.projectId,
        this.apiBase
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
           const origin = window.location.origin;
           const res = await fetch(`${this.apiBase}/api/v1/admin/crawl-jobs`, {
             method: 'POST',
             headers: { 'Content-Type': 'application/json' },
             body: JSON.stringify({ 
                origin, 
                urls: [`${origin}/`, `${origin}/conditions`, `${origin}/faq`] 
             })
           });
           
           if (res.ok) {
             const { jobId } = await res.json();
             
             // Poll for up to 5s
             for (let i = 0; i < 5; i++) {
                await new Promise(r => setTimeout(r, 1000));
                if (!jobId) break; // if API didn't return jobId, just wait 1s
                try {
                   const statusRes = await fetch(`${this.apiBase}/api/v1/admin/crawl-jobs/${jobId}`);
                   if (statusRes.ok) {
                      const statusData = await statusRes.json();
                      if (statusData.status === 'ready') break;
                   }
                } catch(e) {}
             }

             const overviewRes = await fetch(`${this.apiBase}/api/v1/admin/overview`);
             const data = await overviewRes.json();
             (window as any).__lastCrawlCount = data.sources?.length || 0;
             (window as any).__lastCrawlSources = data.sources || [];
             
             return { count: data.sources?.length || 0, sources: data.sources || [] };
           }
         } catch (e) {
           console.error("Crawl request failed", e);
         }
         return { count: 0, sources: [] };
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
        setTimeout(() => this.resumePendingTask(), 400);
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
        
        setTimeout(() => this.resumePendingTask(), 400);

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
        
        for (let i = 0; i < 20; i++) {
           const snap = this.getSnapshot();
           if (snap.elements && snap.elements.length > 0) break;
           await new Promise(r => setTimeout(r, 100));
        }

        await this.handleSendMessage(msg, true);
      }
    }

    
    private abortController: AbortController | null = null;

    private async handleSendMessage(message: string, isResume = false) {
      if (!this.sessionId) await this.initSession();
      if (!isResume) sessionStorage.setItem('agent_pending_task', message);

      try {
        const snapshot = this.getSnapshot();
        
        this.abortController = new AbortController();
        const res = await fetch(`${this.apiBase}/api/v1/messages`, {
          method: 'POST',
          headers: { 
              'Content-Type': 'application/json',
              'Accept': 'text/event-stream'
          },
          body: JSON.stringify({
            sessionId: this.sessionId,
            message,
            mode: this.ui.mode,
            snapshot
          }),
          signal: this.abortController.signal
        });
        
        if (!res.ok) throw new Error("API response not ok");

        // UI stream handler
        const contentType = res.headers.get('Content-Type') || '';
        if (contentType.includes('text/event-stream') && res.body) {
             const reader = res.body.getReader();
             const decoder = new TextDecoder();
             let buffer = '';
             let navigated = false;
             let currentMessageId = '';
             let currentText = '';
             let lastCitations: any[] = [];
             
             this.ui.showThinking();
             
             try {
                 while (true) {
                     const { value, done } = await reader.read();
                     if (done) break;
                     
                     buffer += decoder.decode(value, { stream: true });
                     const frames = buffer.split(/\r?\n\r?\n/);
                     buffer = frames.pop() || '';
                     
                     for (const frame of frames) {
                         let eventType = '';
                         const dataLines: string[] = [];
                         for (const line of frame.split(/\r?\n/)) {
                             if (line.startsWith('event:')) eventType = line.slice(6).trim();
                             else if (line.startsWith('data:')) dataLines.push(line.slice(5).trim());
                         }
                         const eventData = dataLines.join('\n');
                         if (!eventType || !eventData) continue;
                         
                         const payload = JSON.parse(eventData);
                         this.ui.hideThinking();
                         if (eventType === 'status') {
                             this.ui.updateStatus(payload.label);
                         } else if (eventType === 'text_delta') {
                             this.ui.clearStatus();
                             if (!currentMessageId) {
                                 currentMessageId = crypto.randomUUID();
                                 this.ui.startStreamingMessage(currentMessageId);
                             }
                             currentText += payload.delta;
                             this.ui.updateStreamingMessage(currentMessageId, currentText, lastCitations);
                         } else if (eventType === 'citation') {
                             lastCitations.push(payload);
                             if (currentMessageId) {
                                 this.ui.updateStreamingMessage(currentMessageId, currentText, lastCitations);
                             }
                         } else if (eventType === 'action_proposal') {
                             this.ui.clearStatus();
                             let willNavigate = payload.type === 'navigate';
                             if (payload.type === 'click' && payload.targetElementId) {
                                 const el = getElementById(payload.targetElementId);
                                 if (el && (el.tagName === 'A' || el.closest('a'))) {
                                     willNavigate = true;
                                 }
                             }
                             if (willNavigate) {
                                 sessionStorage.setItem('agent_pending_task', message);
                                 sessionStorage.setItem('agent_panel_open', 'true');
                                 navigated = true;
                             }
                             await this.processAction(payload, message);
                         } else if (eventType === 'task_completion') {
                             if (!navigated) {
                                 sessionStorage.removeItem('agent_pending_task');
                             }
                             this.ui.endStreamingMessage(currentMessageId);
                             if (currentText) {
                                 const finalHtml = this.ui.formatMessageWithCitations(currentText, lastCitations);
                                 this.persistMessage('Agent', finalHtml, 'agent');
                             }
                             currentMessageId = '';
                             currentText = '';
                             lastCitations = [];
                         }
                     }
                 }
                 
                 if (buffer.trim()) {
                     const frame = buffer.trim();
                     let eventType = '';
                     const dataLines = [];
                     for (const line of frame.split(/\r?\n/)) {
                         if (line.startsWith('event:')) eventType = line.slice(6).trim();
                         else if (line.startsWith('data:')) dataLines.push(line.slice(5).trim());
                     }
                     const eventData = dataLines.join('\n');
                     if (eventType && eventData) {
                         try {
                             const payload = JSON.parse(eventData);
                             if (eventType === 'text_delta') {
                                 currentText += payload.delta;
                                 if (currentMessageId) this.ui.updateStreamingMessage(currentMessageId, currentText, lastCitations);
                             } else if (eventType === 'task_completion') {
                                 if (!navigated) sessionStorage.removeItem('agent_pending_task');
                             }
                         } catch(e) {}
                     }
                 }

                 if (currentText) {
                     if (currentMessageId) this.ui.endStreamingMessage(currentMessageId);
                     const finalHtml = this.ui.formatMessageWithCitations(currentText, lastCitations);
                     this.persistMessage('Agent', finalHtml, 'agent');
                     currentMessageId = '';
                     currentText = '';
                     lastCitations = [];
                 }
             } catch (err: any) {
                 if (err.name === 'AbortError') {
                     this.ui.appendMessage('System', 'Stopped.', 'system');
                 } else {
                     throw err;
                 }
             } finally {
                 this.abortController = null;
                 this.ui.clearStatus();
             }
        } else {
             // Fallback JSON handling
             const data = await res.json();
             await this.processEvents(data.events, message);
        }
      } catch (err: any) {
        if (err.name !== 'AbortError') {
            this.ui.appendMessage('System', 'Failed to reach agent service.', 'system');
        }
      }
    }

    public stopGeneration() {
        if (this.abortController) {
            this.abortController.abort();
            this.abortController = null;
        }
    }

    private async processAction(payload: any, originalMessage: string) {
       payload.requiresConfirmation = payload.type === 'submit_form' && this.config.requireConfirmation !== false;
       
       let willNavigate = payload.type === 'navigate';
       if (payload.type === 'click' && payload.targetElementId) {
          const el = getElementById(payload.targetElementId);
          if (el && (el.tagName === 'A' || el.closest('a'))) {
              willNavigate = true;
          }
       }
       if (willNavigate) {
          sessionStorage.setItem('agent_pending_task', originalMessage);
          sessionStorage.setItem('agent_panel_open', 'true');
       }

       this.ui.showActionProgress(payload);
       const result = await executeAction(payload, async (a) => await this.ui.requestConfirmation(a));
       this.ui.updateActionProgress(payload.actionId, result.status);

       try {
           fetch(`${this.apiBase}/api/v1/action-results`, {
               method: 'POST',
               headers: { 'Content-Type': 'application/json' },
               body: JSON.stringify(result)
           }).catch(() => {});
       } catch (e) {}
       

    }

    private async processEvents(events: any[], originalMessage: string) {
      if (!events || !events.length) return;
      
      const msgEvent = events.find(e => e.type === 'message');
      const citations = events.filter(e => e.type === 'citation');
      
      if (msgEvent || citations.length > 0) {
         let citationsHtml = '';
         if (citations.length > 0) {
             const uniqueCitations = new Map();
             for (const c of citations) {
                 let url = c.payload.url.replace(/\/$/, '');
                 if (!uniqueCitations.has(url)) {
                     uniqueCitations.set(url, c.payload);
                 }
             }
             const chips = Array.from(uniqueCitations.values()).map((c: any) => `<a href="${c.url}" target="_blank" rel="noopener noreferrer" style="display:inline-flex; align-items:center; gap:4px; margin-right:6px; margin-top:6px; padding:4px 10px; font-size:12px; background:#f1f5f9; color:#475569; border: 1px solid #e2e8f0; border-radius:16px; text-decoration:none;">📄 ${c.title}</a>`).join('');
             citationsHtml = `<div style="margin-top: 12px; padding-top: 12px; border-top: 1px solid #f1f5f9;">${chips}</div>`;
         }
         
         const msgText = msgEvent ? msgEvent.payload.text : '';
         const fullHtml = `<div class="msg-body">${msgText}</div>${citationsHtml}`;
         this.ui.appendMessage('Agent', fullHtml, 'agent');
         this.persistMessage('Agent', fullHtml, 'agent');
      }

      let navigated = false;
      if (events.some(e => e.type === 'action_proposal' && (e.payload.type === 'navigate' || (e.payload.type === 'click' && (() => { const el = getElementById(e.payload.targetElementId); return el && (el.tagName === 'A' || el.closest('a')); })())))) {
          navigated = true;
      }

      for (const ev of events) {
        if (ev.type === 'action_proposal') {
          await this.processAction(ev.payload, originalMessage);
        } else if (ev.type === 'task_completion') {
           if (!navigated) sessionStorage.removeItem('agent_pending_task');
        }
      }
      
      if (!navigated) {
          sessionStorage.removeItem('agent_pending_task');
      }
    }
  }

(window as any).WebsiteAgent = new WebsiteAgentSDK();
}
