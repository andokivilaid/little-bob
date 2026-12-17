import { WidgetUI, AdminAuthResponse } from './ui';
import { collectSnapshot, resetNavigation, setConfig as setCollectorConfig, getElementById } from './collector';
import { executeAction, setCursor, setWidgetResizeHandler } from './executor';
import { AssistantCursor } from './cursor';
import { capturePageScreenshot } from './screenshot';
import { ActionFeedbackItem, AssistantMode, AttachmentPayload, PageContext, PageTrailEntry } from '../shared/contracts';

const MAX_LOOP_TURNS = 6;
const PENDING_TASK_TTL_MS = 2 * 60 * 1000;

function redactAdminLoginMessage(text: string): string {
  const loginPatterns = [
    /\b(?:my\s+)?(?:admin\s+)?password\s*(?:is|:|=)\s*\S+/i,
    /\bunlock\s+admin\s+(?:with\s+)?\S+/i,
    /\blogin\s+as\s+admin\s+password\s+\S+/i,
  ];
  for (const re of loginPatterns) {
    if (re.test(text)) {
      return 'Admin login: ••••••••';
    }
  }
  return text;
}

interface ProcessedActionOutcome {
  actionId: string;
  type: string;
  targetElementId?: string;
  status: string;
  error?: string;
  summary?: string;
  screenshot?: { mimeType: string; data: string; width: number; height: number };
  willNavigate: boolean;
  resizeState?: string;
}

if ((window as any).__WEBSITE_AGENT_MOUNTED__) {
  console.warn('Website Agent already mounted.');
} else {
  (window as any).__WEBSITE_AGENT_MOUNTED__ = true;

  class WebsiteAgentSDK {
    public ui: WidgetUI;
    private projectId: string | null;
    private sessionId: string | null = null;
    private debounceTimer: any = null;
    private pageSyncTimer: any = null;
    private proactiveTimer: any = null;
    private lastSyncedPageKey: string = '';
    private apiBase: string;
    private cursor: AssistantCursor;
    public config: any = {};
    private abortController: AbortController | null = null;

    constructor() {
      const script =
        (document.currentScript as HTMLScriptElement | null) ||
        (document.querySelector('script[src*="widget.js"]') as HTMLScriptElement | null);
      this.projectId = script?.getAttribute('data-project-id') || 'website_agent_site';

      const scriptSrc = script?.src;
      this.apiBase =
        script?.getAttribute('data-api-base') ||
        (scriptSrc ? new URL(scriptSrc).origin : window.location.origin);

      this.sessionId = sessionStorage.getItem('agent_session_id');

      this.cursor = new AssistantCursor();
      setCursor(this.cursor);

      this.ui = new WidgetUI(
        (msg, attachments) => this.sendMessage(msg, attachments),
        mode => this.handleModeChange(mode),
        this.projectId,
        this.apiBase
      );

      setWidgetResizeHandler(args => this.ui.setWidgetSize(args));
      this.ui.stopGeneration = () => this.stopGeneration();
      this.ui.onPanelToggle = open => {
        if (open) {
          clearTimeout(this.proactiveTimer);
          this.proactiveTimer = null;
        } else if (this.config.pauseOnClose !== false) {
          this.cursor.hide();
        }
      };

      this.ui.onScreenshotRequest = async () => {
        try {
          const shot = await capturePageScreenshot();
          return {
            id: crypto.randomUUID(),
            name: `screenshot-${Date.now()}.jpg`,
            mimeType: shot.mimeType,
            size: Math.round((shot.data.length * 3) / 4),
            data: shot.data,
            kind: 'screenshot',
          };
        } catch {
          return null;
        }
      };

      this.ui.onAdminAuth = async (action, password): Promise<AdminAuthResponse> => {
        if (!this.sessionId) await this.initSession();
        try {
          const res = await fetch(`${this.apiBase}/api/v1/admin/auth`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action,
              sessionId: this.sessionId,
              password,
            }),
          });
          const data = await res.json();
          return {
            authenticated: Boolean(data?.authenticated),
            error: data?.error,
            locked: Boolean(data?.locked),
            retryAfterSeconds: data?.retryAfterSeconds,
            remainingAttempts: data?.remainingAttempts,
          };
        } catch {
          return { authenticated: false, error: 'Network error. Please try again.' };
        }
      };

      this.ui.onAdminSave = async cfg => {
        this.applyLiveConfig(cfg);
        try {
          const res = await fetch(`${this.apiBase}/api/v1/admin/overview`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(cfg),
          });
          return res.ok;
        } catch (e) {
          console.error('Admin save failed', e);
          return false;
        }
      };

      this.ui.onCrawl = async () => {
        try {
          const origin = window.location.origin;
          const snap = this.getSnapshot();
          const discoveredUrls = (snap.siteLinks || []).map(l => l.href);
          const seedUrls = Array.from(
            new Set([`${origin}/`, ...discoveredUrls])
          ).slice(0, 25);

          const res = await fetch(`${this.apiBase}/api/v1/admin/crawl-jobs`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              origin,
              urls: seedUrls,
            }),
          });

          if (res.ok) {
            const { jobId } = await res.json();
            for (let i = 0; i < 5; i++) {
              await new Promise(r => setTimeout(r, 1000));
              if (!jobId) break;
              try {
                const statusRes = await fetch(`${this.apiBase}/api/v1/admin/crawl-jobs/${jobId}`);
                if (statusRes.ok) {
                  const statusData = await statusRes.json();
                  if (statusData.status === 'ready') break;
                }
              } catch {
                // Ignore polling error
              }
            }

            const overviewRes = await fetch(`${this.apiBase}/api/v1/admin/overview`);
            const data = await overviewRes.json();
            (window as any).__lastCrawlCount = data.sources?.length || 0;
            (window as any).__lastCrawlSources = data.sources || [];

            return { count: data.sources?.length || 0, sources: data.sources || [] };
          }
        } catch (e) {
          console.error('Crawl request failed', e);
        }
        return { count: 0, sources: [] };
      };

      this.updateCurrentPageUIAndTrail();
      this.setupObservers();
      this.initSession();
    }

    public getCurrentPage(): PageContext {
      const headings = Array.from(document.querySelectorAll('h1, h2, h3'))
        .filter(h => !h.closest('#website-agent-widget'))
        .map(h => ((h as HTMLElement).innerText || h.textContent || '').trim())
        .filter(Boolean)
        .slice(0, 10);

      return {
        url: window.location.href,
        path: window.location.pathname || '/',
        hash: window.location.hash || '',
        title: document.title || '',
        headings,
        updatedAt: new Date().toISOString(),
      };
    }

    private getPageTrail(): PageTrailEntry[] {
      try {
        const raw = sessionStorage.getItem('agent_page_trail');
        const parsed = raw ? JSON.parse(raw) : [];
        return Array.isArray(parsed) ? parsed : [];
      } catch {
        return [];
      }
    }

    private updateCurrentPageUIAndTrail(): { pageContext: PageContext; pageTrail: PageTrailEntry[]; changed: boolean } {
      const pageContext = this.getCurrentPage();
      this.ui.setCurrentPage({
        path: pageContext.path,
        hash: pageContext.hash,
        title: pageContext.title,
      });

      const pageKey = `${pageContext.path}${pageContext.hash}|${pageContext.title}`;
      const changed = pageKey !== this.lastSyncedPageKey;
      this.lastSyncedPageKey = pageKey;

      const trail = this.getPageTrail();
      const last = trail[trail.length - 1];
      if (!last || last.url !== pageContext.url) {
        trail.push({
          url: pageContext.url,
          path: pageContext.path,
          hash: pageContext.hash,
          title: pageContext.title,
          visitedAt: new Date().toISOString(),
        });
        const capped = trail.slice(-10);
        try {
          sessionStorage.setItem('agent_page_trail', JSON.stringify(capped));
        } catch {
          // Ignore
        }
        return { pageContext, pageTrail: capped, changed };
      }
      return { pageContext, pageTrail: trail, changed };
    }

    private schedulePageSync() {
      const { pageContext, pageTrail, changed } = this.updateCurrentPageUIAndTrail();
      if (!changed || !this.sessionId) return;

      clearTimeout(this.pageSyncTimer);
      this.pageSyncTimer = setTimeout(() => {
        fetch(`${this.apiBase}/api/v1/sessions`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            projectId: this.projectId,
            sessionId: this.sessionId,
            pageContext,
            pageTrail,
          }),
        }).catch(() => {});
      }, 250);
    }

    private scheduleProactiveGreeting() {
      clearTimeout(this.proactiveTimer);
      this.proactiveTimer = null;

      if (!this.config?.proactiveEnabled) return;
      if (this.ui.getWidgetSize().open) return;

      const oncePerSession = this.config.proactiveOncePerSession !== false;
      if (oncePerSession && sessionStorage.getItem('agent_proactive_shown') === '1') {
        return;
      }

      const delayMs = Math.max(1, Math.min(120, Number(this.config.proactiveDelaySeconds) || 5)) * 1000;
      this.proactiveTimer = setTimeout(() => {
        if (this.ui.getWidgetSize().open) return;
        if (oncePerSession && sessionStorage.getItem('agent_proactive_shown') === '1') return;

        if (oncePerSession) {
          sessionStorage.setItem('agent_proactive_shown', '1');
        }

        const template =
          this.config.proactiveMessage || 'Hi! Need help exploring this page or filling out a form?';
        const resolved = template
          .replace(/\{page\}/g, window.location.pathname || '/')
          .replace(/\{title\}/g, document.title || 'this page');

        if (this.config.proactiveMode === 'open') {
          this.open();
          this.ui.appendMessage('Agent', resolved, 'agent');
          this.persistMessage('Agent', resolved, 'agent');
        } else {
          this.ui.showProactiveCallout(
            resolved,
            () => {
              this.open();
              this.ui.appendMessage('Agent', resolved, 'agent');
              this.persistMessage('Agent', resolved, 'agent');
            },
            () => {
              sessionStorage.setItem('agent_proactive_shown', '1');
            }
          );
        }
      }, delayMs);
    }

    private applyLiveConfig(cfg: any) {
      if (!cfg) return;
      this.config = { ...this.config, ...cfg };
      this.ui.applyConfig(this.config);
      setCollectorConfig(this.config);
      this.cursor.configure({
        enabled: this.config.animatedCursor !== false,
        speed: this.config.cursorSpeed,
        durationMs: this.config.cursorDurationMs,
        brandColor: this.config.brandColor,
        showLabel: this.config.showCursorLabel !== false,
      });
      this.scheduleProactiveGreeting();
    }

    public setConfig(cfg: any) {
      this.applyLiveConfig(cfg);
    }

    public resize(opts: {
      state?: 'open' | 'close' | 'closed' | 'reopen' | 'compact' | 'default' | 'expanded' | 'collapsed';
      width?: number;
      height?: number;
      reopenAfterMs?: number;
    }) {
      this.ui.setWidgetSize(opts);
    }

    public open() {
      this.ui.togglePanel(true);
    }

    public close() {
      this.ui.togglePanel(false);
    }

    public reopen() {
      this.ui.setWidgetSize({ state: 'reopen' });
    }

    public expand() {
      this.ui.setWidgetSize({ state: 'expanded' });
    }

    public compact() {
      this.ui.setWidgetSize({ state: 'compact' });
    }

    public collapse() {
      this.ui.setWidgetSize({ state: 'collapsed' });
    }

    private setupObservers() {
      const observer = new MutationObserver(() => {
        clearTimeout(this.debounceTimer);
        this.debounceTimer = setTimeout(() => {
          this.schedulePageSync();
        }, 250);
      });
      observer.observe(document.body, { childList: true, subtree: true, attributes: true });

      const titleEl = document.querySelector('title');
      if (titleEl) {
        const titleObserver = new MutationObserver(() => this.schedulePageSync());
        titleObserver.observe(titleEl, { childList: true, subtree: true, characterData: true });
      }

      const handleNav = () => {
        resetNavigation();
        this.schedulePageSync();
        if (this.config?.proactiveOncePerSession === false) {
          this.scheduleProactiveGreeting();
        }
        setTimeout(() => this.resumePendingTask(), 400);
      };

      window.addEventListener('popstate', handleNav);
      window.addEventListener('hashchange', handleNav);

      const pushState = history.pushState;
      history.pushState = function (...args) {
        pushState.apply(this, args);
        handleNav();
      };
      const replaceState = history.replaceState;
      history.replaceState = function (...args) {
        replaceState.apply(this, args);
        handleNav();
      };
    }

    private async initSession() {
      try {
        const { pageContext, pageTrail } = this.updateCurrentPageUIAndTrail();
        const res = await fetch(`${this.apiBase}/api/v1/sessions`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            projectId: this.projectId,
            sessionId: this.sessionId,
            pageContext,
            pageTrail,
          }),
        });
        const data = await res.json();
        this.sessionId = data.sessionId;
        sessionStorage.setItem('agent_session_id', this.sessionId!);

        if (data.config) {
          this.applyLiveConfig(data.config);
          this.ui.populateAdmin();
        }
        if (typeof data.isAdmin === 'boolean') {
          this.ui.setAdminState(data.isAdmin);
        }

        if (
          data.config?.autoIndexOnLoad !== false &&
          data.sourcesCount === 0 &&
          typeof window !== 'undefined'
        ) {
          const origin = window.location.origin;
          const snap = this.getSnapshot();
          const discovered = (snap.siteLinks || []).map(l => l.href);
          const seedUrls = Array.from(new Set([`${origin}/`, ...discovered])).slice(0, 20);
          fetch(`${this.apiBase}/api/v1/admin/crawl-jobs`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ origin, urls: seedUrls }),
          }).catch(() => {});
        }

        if (sessionStorage.getItem('agent_panel_open') === 'true') {
          this.open();
        }

        const msgs = JSON.parse(sessionStorage.getItem('agent_messages') || '[]');
        msgs.forEach((m: any) => this.ui.appendMessage(m.sender, m.text, m.type, m.attachments));

        setTimeout(() => this.resumePendingTask(), 400);
      } catch (err) {
        console.error('Agent init failed', err);
      }
    }

    private persistMessage(
      sender: string,
      text: string,
      type: 'user' | 'agent' | 'system',
      attachments?: AttachmentPayload[]
    ) {
      const msgs = JSON.parse(sessionStorage.getItem('agent_messages') || '[]');
      msgs.push({
        sender,
        text,
        type,
        attachments: attachments?.map(a => ({ ...a, data: a.data.slice(0, 200000) })),
      });
      sessionStorage.setItem('agent_messages', JSON.stringify(msgs));
    }

    public setMode(mode: AssistantMode) {
      this.ui.mode = mode;
    }

    public setIdentityEpoch(epoch: number) {
      sessionStorage.setItem('agent_identity_epoch', epoch.toString());
      this.resetPrivateSession();
    }

    public resetPrivateSession() {
      sessionStorage.removeItem('agent_session_id');
      sessionStorage.removeItem('agent_messages');
      sessionStorage.removeItem('agent_pending_task');
      sessionStorage.removeItem('agent_proactive_shown');
      this.sessionId = null;
      this.ui.setAdminState(false);
      this.ui.clearMessages();
      this.initSession();
      this.ui.appendMessage('System', 'Private session reset.', 'system');
    }

    public getSnapshot() {
      return collectSnapshot();
    }

    public async captureScreenshot() {
      return await capturePageScreenshot();
    }

    public sendMessage(text: string, attachments?: AttachmentPayload[]) {
      this.open();
      const displayText = redactAdminLoginMessage(text);
      this.ui.appendMessage('You', displayText, 'user', attachments);
      this.persistMessage('You', displayText, 'user', attachments);
      this.handleSendMessage(text, false, attachments);
    }

    private async handleModeChange(_mode: AssistantMode) {
      // mode is tracked on this.ui.mode
    }

    private async resumePendingTask() {
      const rawPending = sessionStorage.getItem('agent_pending_task');
      if (!rawPending || rawPending === 'null') return;
      sessionStorage.removeItem('agent_pending_task');

      let msg = rawPending;
      let navigatedFrom = '';
      try {
        const parsed = JSON.parse(rawPending);
        if (parsed && typeof parsed.message === 'string') {
          if (typeof parsed.timestamp === 'number' && Date.now() - parsed.timestamp > PENDING_TASK_TTL_MS) {
            return;
          }
          msg = parsed.message;
          navigatedFrom = parsed.navigatedFrom || '';
        }
      } catch {
        // Plain string fallback
      }

      for (let i = 0; i < 20; i++) {
        const snap = this.getSnapshot();
        if (snap.elements && snap.elements.length > 0) break;
        await new Promise(r => setTimeout(r, 100));
      }

      await this.handleSendMessage(msg, true, undefined, {
        actionFeedback: [
          {
            actionId: 'nav_resume',
            type: 'navigate',
            status: 'success',
            summary: `Arrived at ${window.location.pathname}${window.location.hash}${navigatedFrom ? ` (from ${navigatedFrom})` : ''}`,
          },
        ],
        loopDepth: 1,
      });
    }

    private async handleSendMessage(
      message: string,
      isResume = false,
      attachments?: AttachmentPayload[],
      extraBody?: {
        screenshot?: { mimeType: string; data: string; width: number; height: number };
        actionFeedback?: ActionFeedbackItem[] | string;
        loopDepth?: number;
      }
    ) {
      if (!this.sessionId) await this.initSession();
      const loopDepth = extraBody?.loopDepth ?? 0;

      if (!isResume && !extraBody) {
        const safePending = redactAdminLoginMessage(message);
        if (safePending === message) {
          sessionStorage.setItem(
            'agent_pending_task',
            JSON.stringify({ message, navigatedFrom: window.location.pathname + window.location.hash, timestamp: Date.now() })
          );
        }
      }

      const executedActions: ActionFeedbackItem[] = [];
      const outcomes: ProcessedActionOutcome[] = [];
      let capturedScreenshot: { mimeType: string; data: string; width: number; height: number } | undefined = undefined;
      let navigated = false;
      let userInterrupted = false;
      let aborted = false;
      let emittedAssistantText = false;

      try {
        const snapshot = this.getSnapshot();
        const screenshotAtt = attachments?.find(a => a.kind === 'screenshot');
        const payloadScreenshot =
          extraBody?.screenshot ||
          (screenshotAtt
            ? {
                mimeType: screenshotAtt.mimeType,
                data: screenshotAtt.data,
                width: 1280,
                height: 720,
              }
            : undefined);

        this.abortController = new AbortController();
        const res = await fetch(`${this.apiBase}/api/v1/messages`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'text/event-stream',
          },
          body: JSON.stringify({
            sessionId: this.sessionId,
            message,
            mode: this.ui.mode,
            snapshot,
            attachments: attachments && attachments.length > 0 ? attachments : undefined,
            screenshot: payloadScreenshot,
            actionFeedback: extraBody?.actionFeedback,
          }),
          signal: this.abortController.signal,
        });

        if (!res.ok) throw new Error('API response not ok');

        const contentType = res.headers.get('Content-Type') || '';
        if (contentType.includes('text/event-stream') && res.body) {
          const reader = res.body.getReader();
          const decoder = new TextDecoder();
          let buffer = '';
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
                } else if (eventType === 'config_updated') {
                  this.applyLiveConfig(payload.config || payload);
                } else if (eventType === 'admin_status') {
                  this.ui.setAdminState(Boolean(payload.isAdmin));
                } else if (eventType === 'text_delta') {
                  this.ui.clearStatus();
                  if (!currentMessageId) {
                    currentMessageId = crypto.randomUUID();
                    this.ui.startStreamingMessage(currentMessageId);
                  }
                  currentText += payload.delta;
                  if (currentText.trim()) emittedAssistantText = true;
                  this.ui.updateStreamingMessage(currentMessageId, currentText, lastCitations);
                } else if (eventType === 'citation') {
                  lastCitations.push(payload);
                  if (currentMessageId) {
                    this.ui.updateStreamingMessage(currentMessageId, currentText, lastCitations);
                  }
                } else if (eventType === 'action_proposal') {
                  this.ui.clearStatus();
                  const outcome = await this.processAction(payload, message);
                  outcomes.push(outcome);
                  if (outcome.willNavigate) navigated = true;
                  if (outcome.status === 'user_interrupted') userInterrupted = true;
                  if (outcome.screenshot) capturedScreenshot = outcome.screenshot;
                  executedActions.push({
                    actionId: outcome.actionId,
                    type: outcome.type,
                    targetElementId: outcome.targetElementId,
                    status: outcome.status,
                    error: outcome.error,
                    summary: outcome.summary,
                  });
                } else if (eventType === 'task_completion') {
                  this.ui.endStreamingMessage(currentMessageId);
                  if (currentText) {
                    emittedAssistantText = true;
                    this.persistMessage('Agent', currentText, 'agent');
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
              const dataLines: string[] = [];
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
                    if (currentText.trim()) emittedAssistantText = true;
                    if (currentMessageId) this.ui.updateStreamingMessage(currentMessageId, currentText, lastCitations);
                  } else if (eventType === 'config_updated') {
                    this.applyLiveConfig(payload.config || payload);
                  } else if (eventType === 'admin_status') {
                    this.ui.setAdminState(Boolean(payload.isAdmin));
                  }
                } catch {
                  // Ignore trailing parse error
                }
              }
            }

            if (currentText) {
              emittedAssistantText = true;
              if (currentMessageId) this.ui.endStreamingMessage(currentMessageId);
              this.persistMessage('Agent', currentText, 'agent');
              currentMessageId = '';
              currentText = '';
              lastCitations = [];
            }
          } catch (err: any) {
            if (err.name === 'AbortError') {
              aborted = true;
              this.ui.appendMessage('System', 'Stopped.', 'system');
            } else {
              throw err;
            }
          } finally {
            this.abortController = null;
            this.ui.clearStatus();
          }
        } else {
          const data = await res.json();
          const evResult = await this.processEvents(data.events, message);
          executedActions.push(...evResult.executedActions);
          outcomes.push(...evResult.outcomes);
          if (evResult.navigated) navigated = true;
          if (evResult.userInterrupted) userInterrupted = true;
          if (evResult.capturedScreenshot) capturedScreenshot = evResult.capturedScreenshot;
          if (evResult.emittedAssistantText) emittedAssistantText = true;
        }

        const isCloseOnlyResize =
          outcomes.length === 1 &&
          outcomes[0].type === 'resize_widget' &&
          ['close', 'closed', 'collapsed'].includes(outcomes[0].resizeState || '') &&
          emittedAssistantText;

        if (
          !aborted &&
          !navigated &&
          !userInterrupted &&
          !isCloseOnlyResize &&
          executedActions.length > 0 &&
          loopDepth < MAX_LOOP_TURNS
        ) {
          await new Promise(r => setTimeout(r, 120));
          await this.handleSendMessage(message, true, undefined, {
            screenshot: capturedScreenshot,
            actionFeedback: executedActions,
            loopDepth: loopDepth + 1,
          });
          return;
        }

        if (!navigated) {
          sessionStorage.removeItem('agent_pending_task');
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

    private isCrossDocumentTarget(rawUrl?: string): { willNav: boolean; href: string } {
      if (!rawUrl) return { willNav: false, href: '' };
      try {
        const target = new URL(rawUrl, window.location.href);
        if (target.origin !== window.location.origin) {
          return { willNav: false, href: target.href };
        }
        const sameDoc =
          target.pathname === window.location.pathname &&
          target.search === window.location.search;
        return { willNav: !sameDoc, href: target.href };
      } catch {
        return { willNav: false, href: '' };
      }
    }

    private async processAction(payload: any, originalMessage: string): Promise<ProcessedActionOutcome> {
      payload.requiresConfirmation = payload.type === 'submit_form' && this.config.requireConfirmation !== false;

      let willNavigate = false;
      let targetUrl = '';
      if (payload.type === 'navigate') {
        const check = this.isCrossDocumentTarget(payload.arguments?.url);
        willNavigate = check.willNav;
        targetUrl = check.href;
      } else if (payload.type === 'click' && payload.targetElementId) {
        const el = getElementById(payload.targetElementId);
        const anchor = el?.tagName === 'A' ? (el as HTMLAnchorElement) : (el?.closest('a') as HTMLAnchorElement | null);
        if (anchor && anchor.getAttribute('target') !== '_blank' && !anchor.hasAttribute('download')) {
          const href = anchor.getAttribute('href') || '';
          const check = this.isCrossDocumentTarget(href);
          willNavigate = check.willNav;
          targetUrl = check.href;
        }
      }

      if (willNavigate) {
        sessionStorage.setItem(
          'agent_pending_task',
          JSON.stringify({
            message: originalMessage,
            navigatedFrom: window.location.pathname + window.location.hash,
            targetUrl,
            summary: payload.summary,
            timestamp: Date.now(),
          })
        );
        sessionStorage.setItem('agent_panel_open', 'true');
      }

      this.ui.showActionProgress(payload);
      const result = await executeAction(payload, async a => await this.ui.requestConfirmation(a));
      this.ui.updateActionProgress(payload.actionId, result.status);

      try {
        fetch(`${this.apiBase}/api/v1/action-results`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(result),
        }).catch(() => {});
      } catch {
        // Ignore
      }

      if (payload.type === 'capture_screenshot' && result.status === 'success' && result.screenshot) {
        const att: AttachmentPayload = {
          id: crypto.randomUUID(),
          name: 'page-screenshot.jpg',
          mimeType: result.screenshot.mimeType,
          size: Math.round((result.screenshot.data.length * 3) / 4),
          data: result.screenshot.data,
          kind: 'screenshot',
        };
        this.ui.appendMessage('You', 'Captured page screenshot', 'user', [att]);
      }

      return {
        actionId: payload.actionId,
        type: payload.type,
        targetElementId: payload.targetElementId,
        status: result.status,
        error: result.error,
        summary: payload.summary,
        screenshot: result.screenshot,
        willNavigate,
        resizeState: payload.type === 'resize_widget' ? payload.arguments?.state : undefined,
      };
    }

    private async processEvents(
      events: any[],
      originalMessage: string
    ): Promise<{
      executedActions: ActionFeedbackItem[];
      outcomes: ProcessedActionOutcome[];
      navigated: boolean;
      userInterrupted: boolean;
      capturedScreenshot?: { mimeType: string; data: string; width: number; height: number };
      emittedAssistantText: boolean;
    }> {
      const executedActions: ActionFeedbackItem[] = [];
      const outcomes: ProcessedActionOutcome[] = [];
      let navigated = false;
      let userInterrupted = false;
      let capturedScreenshot: { mimeType: string; data: string; width: number; height: number } | undefined = undefined;
      let emittedAssistantText = false;

      if (!events || !events.length) {
        return { executedActions, outcomes, navigated, userInterrupted, emittedAssistantText };
      }

      for (const ev of events) {
        if (ev.type === 'config_updated') {
          this.applyLiveConfig(ev.payload.config || ev.payload);
        } else if (ev.type === 'admin_status') {
          this.ui.setAdminState(Boolean(ev.payload.isAdmin));
        }
      }

      const msgEvent = events.find(e => e.type === 'message');
      const citations = events.filter(e => e.type === 'citation');

      if (msgEvent || citations.length > 0) {
        const msgText = msgEvent ? msgEvent.payload.text : '';
        if (msgText.trim()) emittedAssistantText = true;
        const formatted = this.ui.formatMessageWithCitations(msgText, citations.map(c => c.payload));
        this.ui.appendMessage('Agent', msgText, 'agent');
        this.persistMessage('Agent', formatted || msgText, 'agent');
      }

      for (const ev of events) {
        if (ev.type === 'action_proposal') {
          const outcome = await this.processAction(ev.payload, originalMessage);
          outcomes.push(outcome);
          if (outcome.willNavigate) navigated = true;
          if (outcome.status === 'user_interrupted') userInterrupted = true;
          if (outcome.screenshot) capturedScreenshot = outcome.screenshot;
          executedActions.push({
            actionId: outcome.actionId,
            type: outcome.type,
            targetElementId: outcome.targetElementId,
            status: outcome.status,
            error: outcome.error,
            summary: outcome.summary,
          });
        }
      }

      return { executedActions, outcomes, navigated, userInterrupted, capturedScreenshot, emittedAssistantText };
    }
  }

  const sdkInstance = new WebsiteAgentSDK();
  (window as any).WebsiteAgent = sdkInstance;
  (window as any).LittleBob = sdkInstance;
}
