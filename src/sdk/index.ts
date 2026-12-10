import { WidgetUI } from './ui';
import { collectSnapshot, resetNavigation } from './collector';
import { executeAction } from './executor';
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

    constructor() {
      this.projectId = document.currentScript?.getAttribute('data-project-id') || 'default_project';
      this.sessionId = sessionStorage.getItem('agent_session_id');

      this.ui = new WidgetUI(
        (msg) => this.handleSendMessage(msg),
        (mode) => this.handleModeChange(mode)
      );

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
        const res = await fetch('/api/v1/sessions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ projectId: this.projectId, sessionId: this.sessionId })
        });
        const data = await res.json();
        this.sessionId = data.sessionId;
        sessionStorage.setItem('agent_session_id', this.sessionId!);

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
      this.ui.clearMessages(); // Assuming clearMessages is added to UI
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
        const res = await fetch('/api/v1/messages', {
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

      for (const ev of events) {
        if (ev.type === 'message') {
          this.ui.appendMessage('Agent', ev.payload.text, 'agent');
          this.persistMessage('Agent', ev.payload.text, 'agent');
        } else if (ev.type === 'citation') {
          const citation = `<em>Citation: <a href="${ev.payload.url}">${ev.payload.title}</a></em>`;
          this.ui.appendMessage('Agent', citation, 'agent');
          this.persistMessage('Agent', citation, 'agent');
        } else if (ev.type === 'action_proposal') {
          const result = await executeAction(ev.payload, async (a) => await this.ui.requestConfirmation(a));
          
          if (ev.payload.type === 'navigate') {
             sessionStorage.setItem('agent_pending_task', originalMessage);
          }

          const res = await fetch('/api/v1/action-results', {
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
      
      // If we finished processing and no navigation happened to preserve the pending task, clear it.
      if (!events.some(e => e.type === 'action_proposal' && e.payload.type === 'navigate')) {
          sessionStorage.removeItem('agent_pending_task');
      }
    }
  }

  (window as any).WebsiteAgent = new WebsiteAgentSDK();
}
