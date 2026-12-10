import { WidgetUI } from './ui';
import { collectSnapshot, resetNavigation } from './collector';
import { executeAction } from './executor';
import { AssistantMode } from '../shared/contracts';

if ((window as any).__WEBSITE_AGENT_MOUNTED__) {
  console.warn("Website Agent already mounted.");
} else {
  (window as any).__WEBSITE_AGENT_MOUNTED__ = true;

  class WebsiteAgentSDK {
    private ui: WidgetUI;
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
          // Could send passive update if active task exists
        }, 1000);
      });
      observer.observe(document.body, { childList: true, subtree: true, attributes: true });

      const handleNav = () => {
        resetNavigation();
        // Continuing a task logic here via backend check if needed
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
      } catch (err) {
        console.error("Agent init failed", err);
      }
    }

    public open() { this.ui.togglePanel(true); }
    public close() { this.ui.togglePanel(false); }
    public setMode(mode: AssistantMode) { this.ui.mode = mode; }
    
    public setIdentityEpoch(epoch: number) {
      sessionStorage.setItem('agent_identity_epoch', epoch.toString());
      this.resetPrivateSession();
    }
    
    public resetPrivateSession() {
      sessionStorage.removeItem('agent_session_id');
      this.sessionId = null;
      this.initSession();
      this.ui.appendMessage('System', 'Private session reset.', 'system');
    }

    public getSnapshot() {
      return collectSnapshot();
    }

    private async handleModeChange(mode: AssistantMode) {
      // Just local UI state for this demo
    }

    private async handleSendMessage(message: string) {
      if (!this.sessionId) await this.initSession();
      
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
        
        // Handle Server-Sent Events or just JSON response
        const data = await res.json();
        
        if (data.events) {
          for (const ev of data.events) {
            if (ev.type === 'message') {
              this.ui.appendMessage('Agent', ev.payload.text, 'agent');
            } else if (ev.type === 'citation') {
              this.ui.appendMessage('Agent', `<em>Citation: <a href="${ev.payload.url}">${ev.payload.title}</a></em>`, 'agent');
            } else if (ev.type === 'action_proposal') {
              const result = await executeAction(ev.payload, async (a) => await this.ui.requestConfirmation(a));
              
              // Post result back
              await fetch('/api/v1/action-results', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ sessionId: this.sessionId, result })
              });
            }
          }
        }
      } catch (err) {
        this.ui.appendMessage('System', 'Failed to reach agent service.', 'system');
      }
    }
  }

  (window as any).WebsiteAgent = new WebsiteAgentSDK();
}
