import { SourceRecord, CrawlJob, ActionLogRecord } from '../shared/contracts';
import fs from 'fs';
import path from 'path';

const dataDir = path.join(process.cwd(), '.data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

interface StoreData {
  sources: SourceRecord[];
  jobs: CrawlJob[];
  logs: ActionLogRecord[];
  config: {
    requireConfirmation: boolean;
    allowAssistMode: boolean;
    animatedCursor: boolean;
    pauseOnClose: boolean;
    brandColor: string;
    welcomeMessage: string;
    widgetTitle: string;
    excludeSelectors: string;
    redactSelectors: string;
  };
}

const storePath = path.join(dataDir, 'store.json');
let store: StoreData = {
  sources: [], jobs: [], logs: [], config: {
    requireConfirmation: true, allowAssistMode: true,
    animatedCursor: true, pauseOnClose: true,
    brandColor: '#0070f3', welcomeMessage: 'How can I help you today?',
    widgetTitle: 'Assistant', excludeSelectors: '', redactSelectors: ''
  }
};

if (fs.existsSync(storePath)) {
  try {
    const loaded = JSON.parse(fs.readFileSync(storePath, 'utf-8'));
    store = {
      ...loaded,
      config: {
        requireConfirmation: true, allowAssistMode: true,
        animatedCursor: true, pauseOnClose: true,
        brandColor: '#0070f3', welcomeMessage: 'How can I help you today?',
        widgetTitle: 'Assistant', excludeSelectors: '', redactSelectors: '',
        ...loaded.config
      }
    };
  } catch (err) {}
}

function saveStore() {
  fs.writeFileSync(storePath, JSON.stringify(store, null, 2));
}

export const db = {
  getSources: () => store.sources,
  addSource: (s: SourceRecord) => {
    store.sources = store.sources.filter(x => x.url !== s.url);
    store.sources.push(s);
    saveStore();
  },
  getJobs: () => store.jobs,
  addJob: (j: CrawlJob) => {
    store.jobs.push(j);
    saveStore();
  },
  updateJob: (jobId: string, fn: (j: CrawlJob) => void) => {
    const job = store.jobs.find(j => j.jobId === jobId);
    if (job) { fn(job); saveStore(); }
  },
  getLogs: () => store.logs,
  addLog: (l: ActionLogRecord) => {
    store.logs.push(l);
    saveStore();
  },
  getConfig: () => store.config,
  updateConfig: (cfg: Partial<StoreData['config']>) => {
    store.config = { ...store.config, ...cfg };
    saveStore();
  }
};


export interface SessionState {
  lastInteractionId?: string;
  pendingToolCalls?: any[];
}
const sessions = new Map<string, SessionState>();
export const sessionStore = {
  get: (sessionId: string) => {
    if (!sessions.has(sessionId)) sessions.set(sessionId, {});
    return sessions.get(sessionId)!;
  },
  reset: (sessionId: string) => {
    sessions.set(sessionId, { lastInteractionId: undefined, pendingToolCalls: undefined });
  },
  update: (sessionId: string, state: Partial<SessionState>) => {
    const s = sessionStore.get(sessionId);
    Object.assign(s, state);
  }
};

