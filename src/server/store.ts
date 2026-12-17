import {
  SourceRecord,
  CrawlJob,
  ActionLogRecord,
  WidgetConfig,
  WidgetConfigSchema,
  DEFAULT_WIDGET_CONFIG,
  SiteMapEntry,
  PageContext,
  PageTrailEntry,
} from '../shared/contracts';
import fs from 'fs';
import os from 'os';
import path from 'path';

const isTestEnv = process.env.NODE_ENV === 'test' || !!process.env.VITEST;
const bundledDataDir = path.join(process.cwd(), '.data');
const bundledStorePath = path.join(bundledDataDir, 'store.json');
const tmpDataDir = path.join(os.tmpdir(), 'website-agent-data');
const tmpStorePath = path.join(tmpDataDir, 'store.json');

function isDirWritable(dirPath: string): boolean {
  try {
    if (!fs.existsSync(dirPath)) {
      fs.mkdirSync(dirPath, { recursive: true });
    }
    fs.accessSync(dirPath, fs.constants.W_OK);
    return true;
  } catch {
    return false;
  }
}

function resolveWriteStorePath(): string {
  if (process.env.VERCEL || !isDirWritable(bundledDataDir)) {
    return tmpStorePath;
  }
  return bundledStorePath;
}

const writeStorePath = isTestEnv ? bundledStorePath : resolveWriteStorePath();

interface StoreData {
  sources: SourceRecord[];
  jobs: CrawlJob[];
  logs: ActionLogRecord[];
  config: WidgetConfig;
  fileSearchStoreName?: string;
  siteMap: SiteMapEntry[];
  adminPasswordHash?: string;
}

function sanitizeConfig(raw: unknown): WidgetConfig {
  const input = raw && typeof raw === 'object' ? raw : {};
  const parsed = WidgetConfigSchema.safeParse(input);
  if (parsed.success) {
    return {
      ...parsed.data,
      starterPrompts: [...parsed.data.starterPrompts],
    };
  }
  return {
    ...DEFAULT_WIDGET_CONFIG,
    starterPrompts: [...DEFAULT_WIDGET_CONFIG.starterPrompts],
  };
}

let store: StoreData = {
  sources: [],
  jobs: [],
  logs: [],
  config: sanitizeConfig(DEFAULT_WIDGET_CONFIG),
  siteMap: [],
};

if (!isTestEnv) {
  const initialReadPath =
    writeStorePath !== bundledStorePath && fs.existsSync(writeStorePath)
      ? writeStorePath
      : fs.existsSync(bundledStorePath)
        ? bundledStorePath
        : null;

  if (initialReadPath) {
    try {
      const loaded = JSON.parse(fs.readFileSync(initialReadPath, 'utf-8'));
      store = {
        sources: Array.isArray(loaded.sources) ? loaded.sources : [],
        jobs: Array.isArray(loaded.jobs) ? loaded.jobs : [],
        logs: Array.isArray(loaded.logs) ? loaded.logs : [],
        fileSearchStoreName: typeof loaded.fileSearchStoreName === 'string' ? loaded.fileSearchStoreName : undefined,
        siteMap: Array.isArray(loaded.siteMap) ? loaded.siteMap : [],
        adminPasswordHash: typeof loaded.adminPasswordHash === 'string' ? loaded.adminPasswordHash : undefined,
        config: sanitizeConfig(loaded.config),
      };
    } catch {}
  }
}

function saveStore() {
  if (isTestEnv) return;
  try {
    const dir = path.dirname(writeStorePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(writeStorePath, JSON.stringify(store, null, 2));
  } catch {}
}

export const db = {
  getSources: () => store.sources,
  addSource: (s: SourceRecord) => {
    store.sources = store.sources.filter(x => x.url !== s.url);
    store.sources.push(s);
    saveStore();
  },
  removeSource: (sourceIdOrUrl: string) => {
    const before = store.sources.length;
    store.sources = store.sources.filter(
      x => x.sourceId !== sourceIdOrUrl && x.url !== sourceIdOrUrl
    );
    if (store.sources.length !== before) {
      saveStore();
    }
    return store.sources.length < before;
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
  getPublicConfig: (): WidgetConfig => sanitizeConfig(store.config),
  updateConfig: (cfg: Partial<WidgetConfig>) => {
    store.config = sanitizeConfig({ ...store.config, ...cfg });
    saveStore();
  },
  getFileSearchStoreName: () => store.fileSearchStoreName,
  setFileSearchStoreName: (name: string | undefined) => {
    store.fileSearchStoreName = name;
    saveStore();
  },
  getSiteMap: () => store.siteMap,
  upsertSiteMapEntry: (entry: SiteMapEntry) => {
    store.siteMap = store.siteMap.filter(e => e.url !== entry.url && e.path !== entry.path);
    store.siteMap.push(entry);
    saveStore();
  },
  getAdminPasswordHash: () => store.adminPasswordHash,
  setAdminPasswordHash: (hash: string) => {
    store.adminPasswordHash = hash;
    saveStore();
  },
};


export interface SessionState {
  lastInteractionId?: string;
  pendingToolCalls?: any[];
  isAdmin?: boolean;
  adminSince?: string;
  adminLastActiveAt?: string;
  lastScreenshot?: {
    mimeType: string;
    data: string;
    capturedAt: string;
    url: string;
  };
  history?: Array<{ role: 'user' | 'assistant'; text: string }>;
  currentPage?: PageContext;
  pageTrail?: PageTrailEntry[];
  lastMessagePageUrl?: string;
}

const MAX_SESSION_HISTORY = 40;
const MAX_PAGE_TRAIL = 10;
const sessions = new Map<string, SessionState>();
export const sessionStore = {
  get: (sessionId: string) => {
    if (!sessions.has(sessionId)) sessions.set(sessionId, {});
    return sessions.get(sessionId)!;
  },
  reset: (sessionId: string) => {
    sessions.set(sessionId, {
      lastInteractionId: undefined,
      pendingToolCalls: undefined,
      isAdmin: false,
      adminSince: undefined,
      adminLastActiveAt: undefined,
      lastScreenshot: undefined,
      history: undefined,
      currentPage: undefined,
      pageTrail: undefined,
      lastMessagePageUrl: undefined,
    });
  },
  update: (sessionId: string, state: Partial<SessionState>) => {
    const s = sessionStore.get(sessionId);
    Object.assign(s, state);
    if (Array.isArray(s.history) && s.history.length > MAX_SESSION_HISTORY) {
      s.history = s.history.slice(-MAX_SESSION_HISTORY);
    }
    if (Array.isArray(s.pageTrail) && s.pageTrail.length > MAX_PAGE_TRAIL) {
      s.pageTrail = s.pageTrail.slice(-MAX_PAGE_TRAIL);
    }
  }
};

