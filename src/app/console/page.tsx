'use client';

import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  Bot,
  Check,
  Clock,
  Copy,
  FileText,
  Globe,
  Loader2,
  Lock,
  LogOut,
  RefreshCw,
  Shield,
  Sliders,
  Trash2,
  Upload,
} from 'lucide-react';

const INSTALL_SNIPPET = `<script defer src="/sdk/v1/widget.js" data-project-id="little_bob_site"></script>`;
const PROJECT_ID = 'little_bob_site';

type CursorSpeed = 'instant' | 'fast' | 'normal' | 'slow';
type ProactiveMode = 'teaser' | 'open';

type WidgetConfig = {
  widgetTitle: string;
  brandColor: string;
  welcomeMessage: string;
  animatedCursor: boolean;
  cursorSpeed: CursorSpeed;
  showCursorLabel: boolean;
  requireConfirmation: boolean;
  voiceEnabled: boolean;
  allowScreenshots: boolean;
  excludeSelectors: string;
  redactSelectors: string;
  customInstructions: string;
  proactiveEnabled: boolean;
  proactiveDelaySeconds: number;
  proactiveMessage: string;
  proactiveMode: ProactiveMode;
  proactiveOncePerSession: boolean;
};

type Source = {
  sourceId: string;
  url: string;
  title: string;
  fetchedAt?: string;
  hash?: string;
  sourceType?: 'crawl' | 'upload';
  mimeType?: string;
};

type ActionLog = { logId: string; timestamp: string; action: string; target?: string; summary: string };

type Overview = {
  sources: Source[];
  logs: ActionLog[];
  config: Partial<WidgetConfig>;
  modelProvider?: string;
};

type Lockout = { locked?: boolean; retryAfterSeconds?: number; remainingAttempts?: number };

type Tab = 'overview' | 'knowledge' | 'logs' | 'security';

const TABS: { id: Tab; label: string; icon: typeof Sliders }[] = [
  { id: 'overview', label: 'Overview & Config', icon: Sliders },
  { id: 'knowledge', label: 'Knowledge & Indexing', icon: Globe },
  { id: 'logs', label: 'Action Logs', icon: Activity },
  { id: 'security', label: 'Security & Access', icon: Shield },
];

const CONFIG_DEFAULTS: WidgetConfig = {
  widgetTitle: 'Little Bob',
  brandColor: '#1d4ed8',
  welcomeMessage: 'How can I help you today?',
  animatedCursor: true,
  cursorSpeed: 'normal',
  showCursorLabel: true,
  requireConfirmation: true,
  voiceEnabled: true,
  allowScreenshots: true,
  excludeSelectors: '',
  redactSelectors: '',
  customInstructions: '',
  proactiveEnabled: false,
  proactiveDelaySeconds: 5,
  proactiveMessage: 'Hi! Need help exploring this page or filling out a form?',
  proactiveMode: 'teaser',
  proactiveOncePerSession: true,
};

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

/** Returns every distinct widget instance exposed on window (LittleBob and WebsiteAgent may be the same object). */
function widgetInstances(): any[] {
  if (typeof window === 'undefined') return [];
  const w = window as any;
  return Array.from(new Set([w.LittleBob, w.WebsiteAgent].filter(Boolean)));
}

function toConfig(raw: Partial<WidgetConfig> | undefined): WidgetConfig {
  return { ...CONFIG_DEFAULTS, ...(raw || {}) } as WidgetConfig;
}

function getSessionId(): string {
  return typeof window === 'undefined' ? '' : sessionStorage.getItem('agent_session_id') || '';
}

async function ensureSessionId(): Promise<string> {
  let sessionId = getSessionId();
  if (sessionId) return sessionId;
  const res = await fetch('/api/v1/sessions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ projectId: PROJECT_ID }),
  });
  if (res.ok) {
    const json = await res.json();
    sessionId = json.sessionId || '';
    if (sessionId) sessionStorage.setItem('agent_session_id', sessionId);
  }
  return sessionId;
}

function postAuth(body: Record<string, unknown>) {
  return fetch('/api/v1/admin/auth', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

function formatClock(totalSeconds: number) {
  const s = Math.max(0, totalSeconds);
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function formatTime(iso?: string) {
  if (!iso) return '—';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString();
}

/* ------------------------------------------------------------------ */
/* Small UI primitives                                                 */
/* ------------------------------------------------------------------ */

function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-xl border border-zinc-200 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04)] ${className}`}>{children}</div>;
}

function CardHeader({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-zinc-200 px-5 py-4">
      <div>
        <h2 className="text-sm font-semibold text-zinc-950">{title}</h2>
        {description && <p className="mt-0.5 text-[13px] text-zinc-500">{description}</p>}
      </div>
      {action}
    </div>
  );
}

function Badge({ children, tone = 'zinc' }: { children: ReactNode; tone?: 'zinc' | 'green' | 'red' | 'blue' }) {
  const tones = {
    zinc: 'border-zinc-200 bg-zinc-50 text-zinc-700',
    green: 'border-emerald-200 bg-emerald-50 text-emerald-700',
    red: 'border-red-200 bg-red-50 text-red-700',
    blue: 'border-blue-200 bg-blue-50 text-blue-700',
  };
  return <span className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium ${tones[tone]}`}>{children}</span>;
}

function Button({
  children,
  variant = 'primary',
  className = '',
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'outline' | 'danger' | 'ghost' }) {
  const variants = {
    primary: 'bg-zinc-950 text-white hover:bg-zinc-800',
    outline: 'border border-zinc-200 bg-white text-zinc-950 hover:bg-zinc-50',
    danger: 'border border-red-200 bg-white text-red-600 hover:bg-red-50',
    ghost: 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950',
  };
  return (
    <button
      {...props}
      className={`inline-flex h-9 items-center justify-center gap-2 rounded-lg px-3.5 text-sm font-medium transition-colors disabled:pointer-events-none disabled:opacity-50 ${variants[variant]} ${className}`}
    >
      {children}
    </button>
  );
}

const inputClass =
  'h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-zinc-400 focus:outline-none focus:ring-2 focus:ring-zinc-950/10 disabled:cursor-not-allowed disabled:bg-zinc-50';

function Field({ label, htmlFor, hint, children }: { label: string; htmlFor: string; hint?: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1.5 block text-[13px] font-medium text-zinc-950">
        {label}
      </label>
      {children}
      {hint && <p className="mt-1 text-xs text-zinc-500">{hint}</p>}
    </div>
  );
}

function Toggle({ id, label, description, checked, onChange }: { id: string; label: string; description?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-start justify-between gap-4 py-3">
      <div>
        <label htmlFor={id} className="text-[13px] font-medium text-zinc-950">
          {label}
        </label>
        {description && <p className="text-xs text-zinc-500">{description}</p>}
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${checked ? 'bg-zinc-950' : 'bg-zinc-200'}`}
      >
        <span className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-[18px]' : 'translate-x-0.5'}`} />
      </button>
    </div>
  );
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      type="button"
      variant="outline"
      className="h-8 px-2.5 text-xs"
      onClick={() => {
        navigator.clipboard.writeText(text).catch(() => {});
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      }}
    >
      {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
      {copied ? 'Copied' : 'Copy'}
    </Button>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function Console() {
  const router = useRouter();
  const [authChecked, setAuthChecked] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [expired, setExpired] = useState(false);
  const [adminSince, setAdminSince] = useState<string | undefined>();
  const [expiresAt, setExpiresAt] = useState<string | undefined>();
  const [lockedUntil, setLockedUntil] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  const [data, setData] = useState<Overview | null>(null);
  const [draft, setDraft] = useState<WidgetConfig>(CONFIG_DEFAULTS);
  // Tracks the latest admin state for the widget event handler, so a widget
  // that reports "not admin" on page load does not redirect a locked visitor.
  const isAdminRef = useRef(false);

  useEffect(() => {
    isAdminRef.current = isAdmin;
  }, [isAdmin]);

  const applyLockout = useCallback((lockout?: Lockout) => {
    if (lockout?.locked && lockout.retryAfterSeconds) {
      const t = Date.now();
      setNow(t);
      setLockedUntil(t + lockout.retryAfterSeconds * 1000);
    }
  }, []);

  const fetchOverview = useCallback(async () => {
    try {
      const res = await fetch('/api/v1/admin/overview');
      if (!res.ok) return;
      const json = (await res.json()) as Overview;
      setData(json);
      setDraft(toConfig(json.config));
    } catch {
      // Transient network errors are ignored; the next action retries.
    }
  }, []);

  // Initial session check + live admin state from the widget.
  useEffect(() => {
    let active = true;
    postAuth({ action: 'status', sessionId: getSessionId() })
      .then((res) => res.json())
      .then((json) => {
        if (!active) return;
        const authed = Boolean(json?.authenticated);
        setIsAdmin(authed);
        setExpired(Boolean(json?.expired));
        setAdminSince(json?.adminSince);
        setExpiresAt(json?.expiresAt);
        applyLockout(json?.lockout);
        setAuthChecked(true);
        if (authed) fetchOverview();
      })
      .catch(() => {
        if (active) setAuthChecked(true);
      });

    const onAdminChange = (e: Event) => {
      const detail = (e as CustomEvent<{ isAdmin?: boolean }>).detail;
      if (detail?.isAdmin === false) {
        if (!isAdminRef.current) return;
        isAdminRef.current = false;
        setData(null);
        setIsAdmin(false);
        router.replace('/');
      } else if (detail?.isAdmin === true) {
        setIsAdmin(true);
        setExpired(false);
        setAuthChecked(true);
        fetchOverview();
      }
    };
    window.addEventListener('website-agent:admin-change', onAdminChange);
    return () => {
      active = false;
      window.removeEventListener('website-agent:admin-change', onAdminChange);
    };
  }, [applyLockout, fetchOverview, router]);

  // Lockout countdown.
  useEffect(() => {
    if (!lockedUntil) return;
    const id = setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (t >= lockedUntil) setLockedUntil(null);
    }, 1000);
    return () => clearInterval(id);
  }, [lockedUntil]);

  const secondsLeft = lockedUntil ? Math.max(0, Math.ceil((lockedUntil - now) / 1000)) : 0;

  const onLoggedIn = (json: { adminSince?: string; expiresAt?: string }) => {
    setIsAdmin(true);
    setExpired(false);
    setAdminSince(json.adminSince);
    setExpiresAt(json.expiresAt);
    widgetInstances().forEach((w) => w?.ui?.setAdminState?.(true));
    fetchOverview();
  };

  const logout = async () => {
    try {
      await postAuth({ action: 'logout', sessionId: getSessionId() });
    } catch {
      // Logging out locally still clears the UI.
    }
    setData(null);
    setIsAdmin(false);
    widgetInstances().forEach((w) => w?.ui?.setAdminState?.(false));
    router.replace('/');
  };

  if (!authChecked) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center bg-[#FAFAFA]">
        <div className="flex items-center gap-2 text-sm text-zinc-500">
          <Loader2 className="h-4 w-4 animate-spin" /> Checking admin access…
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <LockScreen
        expired={expired}
        secondsLeft={secondsLeft}
        onLockout={applyLockout}
        onLoggedIn={onLoggedIn}
      />
    );
  }

  return (
    <OperatorConsole
      data={data}
      draft={draft}
      setDraft={setDraft}
      adminSince={adminSince}
      expiresAt={expiresAt}
      refresh={fetchOverview}
      onLogout={logout}
    />
  );
}

/* ------------------------------------------------------------------ */
/* Lock screen                                                         */
/* ------------------------------------------------------------------ */

function LockScreen({
  expired,
  secondsLeft,
  onLockout,
  onLoggedIn,
}: {
  expired: boolean;
  secondsLeft: number;
  onLockout: (l?: Lockout) => void;
  onLoggedIn: (json: { adminSince?: string; expiresAt?: string }) => void;
}) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [remaining, setRemaining] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const locked = secondsLeft > 0;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!password.trim() || locked) return;
    setLoading(true);
    setError('');
    try {
      const sessionId = await ensureSessionId();
      const res = await postAuth({ action: 'login', sessionId, password: password.trim() });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json?.authenticated) {
        setPassword('');
        setRemaining(null);
        onLoggedIn(json);
      } else if (res.status === 429 || json?.locked) {
        setRemaining(0);
        onLockout({ locked: true, retryAfterSeconds: json?.retryAfterSeconds || 300 });
      } else {
        setRemaining(typeof json?.remainingAttempts === 'number' ? json.remainingAttempts : null);
        setError(json?.error || 'Incorrect password. Please try again.');
      }
    } catch {
      setError('Could not verify the password. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-[78vh] items-center justify-center bg-[#FAFAFA] px-5 py-16">
      <Card className="w-full max-w-[420px] p-7">
        <div className="flex items-center gap-2">
          <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-zinc-950 text-white">
            <Bot className="h-5 w-5" />
          </span>
          <span className="flex h-10 w-10 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50 text-zinc-700">
            <Lock className="h-4 w-4" />
          </span>
        </div>
        <h1 className="mt-5 text-xl font-semibold tracking-tight text-zinc-950">Admin Access Required</h1>
        <p className="mt-1.5 text-sm text-zinc-500">Sign in with the admin password to manage Little Bob&apos;s settings, knowledge and logs.</p>

        {expired && !locked && (
          <div role="status" className="mt-5 flex gap-2.5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-[13px] text-amber-800">
            <Clock className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              <strong className="font-medium">Expired session.</strong> You were signed out after 30 minutes without activity. Sign in again.
            </span>
          </div>
        )}

        {locked && (
          <div role="alert" className="mt-5 rounded-lg border border-red-200 bg-red-50 p-4 text-red-800">
            <div className="flex items-center gap-2 text-[13px] font-medium">
              <AlertTriangle className="h-4 w-4" /> Too many failed attempts
            </div>
            <p className="mt-1 text-[13px]">Sign-in is locked to protect this site. Try again in:</p>
            <p className="mt-2 font-mono text-2xl font-semibold tabular-nums">{formatClock(secondsLeft)}</p>
          </div>
        )}

        <form onSubmit={submit} className="mt-6 space-y-4">
          <Field label="Admin password" htmlFor="console-password">
            <input
              id="console-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              autoComplete="current-password"
              disabled={locked}
              className={inputClass}
            />
          </Field>
          {error && !locked && (
            <div role="alert" className="text-[13px] text-red-600">
              {error}
              {remaining !== null && remaining > 0 && !error.includes('remaining') && ` ${remaining} attempt(s) remaining.`}
            </div>
          )}
          <Button type="submit" disabled={loading || locked || !password.trim()} className="w-full">
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />}
            {locked ? `Locked · ${formatClock(secondsLeft)}` : loading ? 'Verifying…' : 'Unlock Admin Console'}
          </Button>
        </form>

        <p className="mt-5 text-xs leading-relaxed text-zinc-500">
          You can also sign in from the chat: open Little Bob and type <span className="font-mono text-zinc-700">my password is …</span>
        </p>
        <div className="mt-5 border-t border-zinc-200 pt-4">
          <Link href="/" className="inline-flex items-center gap-1.5 text-sm text-zinc-600 hover:text-zinc-950">
            <ArrowLeft className="h-4 w-4" /> Back to site
          </Link>
        </div>
      </Card>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Operator console                                                    */
/* ------------------------------------------------------------------ */

function OperatorConsole({
  data,
  draft,
  setDraft,
  adminSince,
  expiresAt,
  refresh,
  onLogout,
}: {
  data: Overview | null;
  draft: WidgetConfig;
  setDraft: (c: WidgetConfig) => void;
  adminSince?: string;
  expiresAt?: string;
  refresh: () => Promise<void>;
  onLogout: () => void;
}) {
  const [tab, setTab] = useState<Tab>('overview');

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-zinc-950">
      <div className="sticky top-16 z-40 border-b border-zinc-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-3 sm:px-8">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-zinc-950 text-white">
              <Bot className="h-[18px] w-[18px]" />
            </span>
            <div>
              <p className="text-sm font-semibold leading-tight">Little Bob</p>
              <p className="text-xs text-zinc-500">Admin Console</p>
            </div>
            <div className="ml-2 hidden items-center gap-2 md:flex">
              <Badge tone="green">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> AI Engine
              </Badge>
              <Badge tone="blue">
                <Shield className="h-3 w-3" /> Session Active
              </Badge>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/" className="inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950">
              <ArrowLeft className="h-4 w-4" /> Back to site
            </Link>
            <Button variant="danger" onClick={onLogout}>
              <LogOut className="h-4 w-4" /> Lock / Log out
            </Button>
          </div>
        </div>
        <div className="mx-auto max-w-6xl px-5 sm:px-8">
          <div role="tablist" aria-label="Console sections" className="-mb-px flex gap-1 overflow-x-auto [scrollbar-width:none]">
            {TABS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={tab === id}
                onClick={() => setTab(id)}
                className={`inline-flex items-center gap-2 whitespace-nowrap border-b-2 px-3 py-2.5 text-sm transition-colors ${
                  tab === id ? 'border-zinc-950 font-medium text-zinc-950' : 'border-transparent text-zinc-500 hover:text-zinc-950'
                }`}
              >
                <Icon className="h-4 w-4" /> {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-6xl px-5 py-8 pb-28 sm:px-8">
        {!data ? (
          <div className="flex items-center gap-2 py-16 text-sm text-zinc-500">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading console…
          </div>
        ) : tab === 'overview' ? (
          <OverviewTab data={data} draft={draft} setDraft={setDraft} refresh={refresh} />
        ) : tab === 'knowledge' ? (
          <KnowledgeTab data={data} refresh={refresh} />
        ) : tab === 'logs' ? (
          <LogsTab logs={data.logs} />
        ) : (
          <SecurityTab adminSince={adminSince} expiresAt={expiresAt} onLogout={onLogout} />
        )}
      </div>
    </div>
  );
}

/* ---------------- Overview & Config ---------------- */

function OverviewTab({
  data,
  draft,
  setDraft,
  refresh,
}: {
  data: Overview;
  draft: WidgetConfig;
  setDraft: (c: WidgetConfig) => void;
  refresh: () => Promise<void>;
}) {
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState<'idle' | 'ok' | 'error'>('idle');
  const set = <K extends keyof WidgetConfig>(key: K, value: WidgetConfig[K]) => {
    setDraft({ ...draft, [key]: value });
    setSaved('idle');
  };

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload: WidgetConfig = {
        ...draft,
        proactiveDelaySeconds: Math.min(120, Math.max(1, Math.round(Number(draft.proactiveDelaySeconds) || 5))),
      };
      const res = await fetch('/api/v1/admin/overview', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.error || 'Save failed');
      const updated = json.config || payload;
      widgetInstances().forEach((w) => w?.setConfig?.(updated));
      setSaved('ok');
      await refresh();
    } catch {
      setSaved('error');
    } finally {
      setSaving(false);
    }
  };

  const kpis = [
    { label: 'Indexed sources', value: String(data.sources.length), icon: FileText },
    { label: 'Action logs', value: String(data.logs.length), icon: Activity },
    { label: 'AI Engine', value: data.modelProvider === 'gemini' ? 'Active · Cloud' : 'Active · Local', icon: Bot },
    { label: 'Cursor speed', value: (data.config.cursorSpeed || 'normal').replace(/^./, (c) => c.toUpperCase()), icon: Sliders },
  ];

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map(({ label, value, icon: Icon }) => (
          <Card key={label} className="p-4">
            <div className="flex items-center justify-between text-zinc-500">
              <span className="text-xs">{label}</span>
              <Icon className="h-4 w-4" />
            </div>
            <p className="mt-2 text-xl font-semibold tracking-tight">{value}</p>
          </Card>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader title="Widget configuration" description="Changes apply to the live widget as soon as you save." />
          <form onSubmit={save} className="space-y-5 p-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Widget title" htmlFor="cfg-title">
                <input id="cfg-title" className={inputClass} value={draft.widgetTitle} onChange={(e) => set('widgetTitle', e.target.value)} />
              </Field>
              <Field label="Brand colour" htmlFor="cfg-color-hex">
                <div className="flex gap-2">
                  <input
                    type="color"
                    aria-label="Pick brand colour"
                    value={/^#[0-9a-f]{6}$/i.test(draft.brandColor) ? draft.brandColor : '#1d4ed8'}
                    onChange={(e) => set('brandColor', e.target.value)}
                    className="h-9 w-11 cursor-pointer rounded-lg border border-zinc-200 bg-white p-1"
                  />
                  <input id="cfg-color-hex" className={`${inputClass} font-mono`} value={draft.brandColor} onChange={(e) => set('brandColor', e.target.value)} />
                </div>
              </Field>
            </div>
            <Field label="Welcome message" htmlFor="cfg-welcome">
              <input id="cfg-welcome" className={inputClass} value={draft.welcomeMessage} onChange={(e) => set('welcomeMessage', e.target.value)} />
            </Field>

            <div>
              <p className="mb-1.5 text-[13px] font-medium">Cursor speed</p>
              <div className="inline-flex rounded-lg border border-zinc-200 bg-zinc-50 p-0.5" role="radiogroup" aria-label="Cursor speed">
                {(['instant', 'fast', 'normal', 'slow'] as CursorSpeed[]).map((s) => (
                  <button
                    key={s}
                    type="button"
                    role="radio"
                    aria-checked={draft.cursorSpeed === s}
                    onClick={() => set('cursorSpeed', s)}
                    className={`rounded-md px-3 py-1.5 text-[13px] capitalize transition ${
                      draft.cursorSpeed === s ? 'bg-white font-medium text-zinc-950 shadow-sm' : 'text-zinc-500 hover:text-zinc-950'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>

            <div className="divide-y divide-zinc-100 rounded-lg border border-zinc-200 px-4">
              <Toggle id="cfg-animated" label="Animated cursor" description="Show the pointer while the assistant acts." checked={draft.animatedCursor} onChange={(v) => set('animatedCursor', v)} />
              <Toggle id="cfg-label" label="Show cursor label" checked={draft.showCursorLabel} onChange={(v) => set('showCursorLabel', v)} />
              <Toggle id="cfg-confirm" label="Require submit confirmation" description="Ask the visitor before a form is submitted." checked={draft.requireConfirmation} onChange={(v) => set('requireConfirmation', v)} />
              <Toggle id="cfg-voice" label="Microphone voice input" description="Let visitors ask questions with their microphone." checked={draft.voiceEnabled} onChange={(v) => set('voiceEnabled', v)} />
              <Toggle id="cfg-shots" label="Allow screenshots" checked={draft.allowScreenshots} onChange={(v) => set('allowScreenshots', v)} />
            </div>

            <div className="space-y-4 rounded-lg border border-zinc-200 bg-zinc-50/50 p-4">
              <div className="flex items-center justify-between gap-3">
                <p className="text-[13px] font-semibold text-zinc-950">Proactive Greeting</p>
                <Badge tone={draft.proactiveEnabled ? 'green' : 'zinc'}>
                  {draft.proactiveEnabled ? `Active · ${draft.proactiveDelaySeconds}s` : 'Off'}
                </Badge>
              </div>
              <div className="divide-y divide-zinc-200/70 rounded-lg border border-zinc-200 bg-white px-4">
                <Toggle
                  id="cfg-proactive-enabled"
                  label="Proactive greeting"
                  description="Automatically greet visitors after they spend time on a page."
                  checked={draft.proactiveEnabled}
                  onChange={(v) => set('proactiveEnabled', v)}
                />
                <Toggle
                  id="cfg-proactive-once"
                  label="Show once per session"
                  description="Only greet a visitor once during their visit."
                  checked={draft.proactiveOncePerSession}
                  onChange={(v) => set('proactiveOncePerSession', v)}
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Delay (seconds)" htmlFor="cfg-proactive-delay" hint="Between 1 and 120 seconds.">
                  <input
                    id="cfg-proactive-delay"
                    type="number"
                    min={1}
                    max={120}
                    className={inputClass}
                    value={draft.proactiveDelaySeconds}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      set('proactiveDelaySeconds', Number.isFinite(val) ? val : 1);
                    }}
                  />
                </Field>
                <Field label="Display style" htmlFor="cfg-proactive-mode">
                  <select
                    id="cfg-proactive-mode"
                    className={inputClass}
                    value={draft.proactiveMode}
                    onChange={(e) => set('proactiveMode', e.target.value as ProactiveMode)}
                  >
                    <option value="teaser">Pop-up bubble above icon</option>
                    <option value="open">Open chat panel automatically</option>
                  </select>
                </Field>
              </div>
              <Field label="Proactive message" htmlFor="cfg-proactive-message" hint="Supports {page} and {title} placeholders.">
                <input
                  id="cfg-proactive-message"
                  className={inputClass}
                  value={draft.proactiveMessage}
                  onChange={(e) => set('proactiveMessage', e.target.value)}
                />
              </Field>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Exclude selectors" htmlFor="cfg-exclude" hint="CSS selectors the assistant ignores.">
                <input id="cfg-exclude" className={`${inputClass} font-mono`} placeholder=".private-notes" value={draft.excludeSelectors} onChange={(e) => set('excludeSelectors', e.target.value)} />
              </Field>
              <Field label="Redact selectors" htmlFor="cfg-redact" hint="CSS selectors whose values are hidden.">
                <input id="cfg-redact" className={`${inputClass} font-mono`} placeholder='input[name="ssn"]' value={draft.redactSelectors} onChange={(e) => set('redactSelectors', e.target.value)} />
              </Field>
            </div>
            <Field label="Custom instructions" htmlFor="cfg-instructions">
              <textarea
                id="cfg-instructions"
                rows={4}
                className={`${inputClass} h-auto py-2`}
                placeholder="Tone, topics to avoid, how to greet visitors…"
                value={draft.customInstructions}
                onChange={(e) => set('customInstructions', e.target.value)}
              />
            </Field>

            <div className="flex items-center gap-3 border-t border-zinc-200 pt-4">
              <Button type="submit" disabled={saving}>
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                Save changes
              </Button>
              {saved === 'ok' && (
                <span className="inline-flex items-center gap-1.5 text-[13px] text-emerald-700">
                  <Check className="h-4 w-4" /> Saved and applied to the widget
                </span>
              )}
              {saved === 'error' && <span className="text-[13px] text-red-600">Could not save. Check the values and try again.</span>}
            </div>
          </form>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader title="Embed snippet" description="Paste before the closing body tag." action={<CopyButton text={INSTALL_SNIPPET} />} />
            <pre className="overflow-x-auto whitespace-pre-wrap break-all p-5 font-mono text-xs leading-relaxed text-zinc-700 [font-variant-ligatures:none]">{INSTALL_SNIPPET}</pre>
          </Card>
          <Card className="p-5">
            <p className="text-[13px] font-medium">Preview</p>
            <div className="mt-3 rounded-lg border border-zinc-200 bg-zinc-50 p-3">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-md text-white" style={{ backgroundColor: draft.brandColor }}>
                  <Bot className="h-4 w-4" />
                </span>
                <span className="text-sm font-medium">{draft.widgetTitle || 'Little Bob'}</span>
              </div>
              <p className="mt-3 rounded-md border border-zinc-200 bg-white px-3 py-2 text-[13px] text-zinc-700">{draft.welcomeMessage}</p>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

/* ---------------- Knowledge & Indexing ---------------- */

function KnowledgeTab({ data, refresh }: { data: Overview; refresh: () => Promise<void> }) {
  const [crawl, setCrawl] = useState<'idle' | 'crawling' | 'ready' | 'failed'>('idle');
  const [upload, setUpload] = useState<{ state: 'idle' | 'uploading' | 'done' | 'error'; message?: string }>({ state: 'idle' });
  const [deleting, setDeleting] = useState<string | null>(null);
  const poll = useRef<ReturnType<typeof setInterval> | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => () => {
    if (poll.current) clearInterval(poll.current);
  }, []);

  const startCrawl = async () => {
    setCrawl('crawling');
    try {
      const res = await fetch('/api/v1/admin/crawl-jobs', { method: 'POST' });
      const job = await res.json();
      if (poll.current) clearInterval(poll.current);
      poll.current = setInterval(async () => {
        try {
          const check = await fetch(`/api/v1/admin/crawl-jobs/${job.jobId}`);
          const j = await check.json();
          if (j.status === 'ready' || j.status === 'failed') {
            if (poll.current) clearInterval(poll.current);
            setCrawl(j.status);
            refresh();
          }
        } catch {
          if (poll.current) clearInterval(poll.current);
          setCrawl('failed');
        }
      }, 1000);
    } catch {
      setCrawl('failed');
    }
  };

  const onUpload = async (e: FormEvent) => {
    e.preventDefault();
    const file = fileRef.current?.files?.[0];
    if (!file) return;
    setUpload({ state: 'uploading' });
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(file);
      });
      const res = await fetch('/api/v1/admin/knowledge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'file', name: file.name, mimeType: file.type || 'text/plain', data: dataUrl.split(',')[1] || '' }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.error || 'Upload failed');
      setUpload({ state: 'done', message: `${file.name} added.` });
      if (fileRef.current) fileRef.current.value = '';
      refresh();
    } catch (err) {
      setUpload({ state: 'error', message: err instanceof Error ? err.message : 'Upload failed' });
    }
  };

  const remove = async (id: string) => {
    setDeleting(id);
    try {
      await fetch(`/api/v1/admin/knowledge?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
      await refresh();
    } finally {
      setDeleting(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader title="Index public website" description="Reads the public pages of this site so answers can link to them." />
          <div className="flex flex-wrap items-center gap-3 p-5">
            <Button onClick={startCrawl} disabled={crawl === 'crawling'}>
              {crawl === 'crawling' ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
              {crawl === 'crawling' ? 'Indexing…' : 'Index public website'}
            </Button>
            {crawl === 'ready' && (
              <Badge tone="green">
                <Check className="h-3 w-3" /> Indexed
              </Badge>
            )}
            {crawl === 'failed' && <Badge tone="red">Indexing failed</Badge>}
          </div>
        </Card>
        <Card>
          <CardHeader title="Upload document" description="Text, Markdown, HTML or CSV files up to 5 MB." />
          <form onSubmit={onUpload} className="flex flex-wrap items-center gap-3 p-5">
            <input
              ref={fileRef}
              type="file"
              aria-label="Document to upload"
              className="block min-w-0 flex-1 text-[13px] text-zinc-600 file:mr-3 file:h-9 file:rounded-lg file:border file:border-zinc-200 file:bg-white file:px-3 file:text-sm file:font-medium file:text-zinc-950 hover:file:bg-zinc-50"
            />
            <Button type="submit" variant="outline" disabled={upload.state === 'uploading'}>
              {upload.state === 'uploading' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
              Upload
            </Button>
            {upload.message && (
              <p className={`w-full text-[13px] ${upload.state === 'error' ? 'text-red-600' : 'text-emerald-700'}`}>{upload.message}</p>
            )}
          </form>
        </Card>
      </div>

      <Card className="overflow-hidden">
        <CardHeader title="Indexed pages & files" description={`${data.sources.length} source(s)`} />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="bg-zinc-50 text-xs text-zinc-500">
              <tr>
                <th className="px-5 py-2.5 font-medium">Title</th>
                <th className="px-5 py-2.5 font-medium">URL / type</th>
                <th className="px-5 py-2.5 font-medium">Updated</th>
                <th className="px-5 py-2.5 font-medium">Hash</th>
                <th className="px-5 py-2.5" />
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {data.sources.map((s) => (
                <tr key={s.sourceId}>
                  <td className="max-w-[220px] truncate px-5 py-3 font-medium text-zinc-950">{s.title || 'Untitled'}</td>
                  <td className="px-5 py-3">
                    {s.sourceType === 'upload' ? (
                      <Badge>
                        <FileText className="h-3 w-3" /> {s.mimeType || 'file'}
                      </Badge>
                    ) : (
                      <span className="font-mono text-xs text-zinc-600">{s.url}</span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-5 py-3 text-xs text-zinc-500">{formatTime(s.fetchedAt)}</td>
                  <td className="px-5 py-3 font-mono text-xs text-zinc-500">{s.hash ? `${s.hash.slice(0, 10)}…` : '—'}</td>
                  <td className="px-5 py-3 text-right">
                    <Button
                      variant="ghost"
                      className="h-8 px-2 text-red-600 hover:bg-red-50 hover:text-red-700"
                      aria-label={`Delete ${s.title}`}
                      disabled={deleting === s.sourceId}
                      onClick={() => remove(s.sourceId)}
                    >
                      {deleting === s.sourceId ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                    </Button>
                  </td>
                </tr>
              ))}
              {data.sources.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-5 py-10 text-center text-sm text-zinc-500">
                    Nothing indexed yet. Index the website or upload a document.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

/* ---------------- Action Logs ---------------- */

function LogsTab({ logs }: { logs: ActionLog[] }) {
  const rows = [...logs].reverse().slice(0, 100);
  return (
    <Card className="overflow-hidden">
      <CardHeader title="Action logs" description="Most recent actions the assistant performed in visitors' browsers." />
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="bg-zinc-50 text-xs text-zinc-500">
            <tr>
              <th className="px-5 py-2.5 font-medium">Timestamp</th>
              <th className="px-5 py-2.5 font-medium">Action</th>
              <th className="px-5 py-2.5 font-medium">Target</th>
              <th className="px-5 py-2.5 font-medium">Summary</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {rows.map((l) => (
              <tr key={l.logId}>
                <td className="whitespace-nowrap px-5 py-3 text-xs text-zinc-500">{formatTime(l.timestamp)}</td>
                <td className="px-5 py-3">
                  <Badge>{l.action}</Badge>
                </td>
                <td className="max-w-[200px] truncate px-5 py-3 font-mono text-xs text-zinc-600">{l.target || '—'}</td>
                <td className="px-5 py-3 text-zinc-950">{l.summary}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 && (
          <div className="flex flex-col items-center gap-2 px-5 py-14 text-center">
            <Activity className="h-6 w-6 text-zinc-300" />
            <p className="text-sm font-medium">No actions yet</p>
            <p className="text-[13px] text-zinc-500">When the assistant fills a form or clicks a button, it appears here.</p>
          </div>
        )}
      </div>
    </Card>
  );
}

/* ---------------- Security & Access ---------------- */

function SecurityTab({ adminSince, expiresAt, onLogout }: { adminSince?: string; expiresAt?: string; onLogout: () => void }) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const change = async (e: FormEvent) => {
    e.preventDefault();
    if (!next.trim()) return setResult({ ok: false, message: 'Enter a new password.' });
    if (next !== confirm) return setResult({ ok: false, message: 'The new passwords do not match.' });
    setBusy(true);
    setResult(null);
    try {
      const res = await postAuth({ action: 'change_password', sessionId: getSessionId(), password: current, newPassword: next.trim() });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || json?.error) throw new Error(json?.error || 'Could not change the password.');
      setCurrent('');
      setNext('');
      setConfirm('');
      setResult({ ok: true, message: 'Password changed. Use it next time you sign in.' });
    } catch (err) {
      setResult({ ok: false, message: err instanceof Error ? err.message : 'Could not change the password.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="space-y-6">
        <Card>
          <CardHeader title="Active admin session" action={<Badge tone="green"><span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Active</Badge>} />
          <dl className="divide-y divide-zinc-100 px-5 text-sm">
            <div className="flex justify-between gap-4 py-3">
              <dt className="text-zinc-500">Unlocked since</dt>
              <dd className="text-right font-medium">{formatTime(adminSince)}</dd>
            </div>
            <div className="flex justify-between gap-4 py-3">
              <dt className="text-zinc-500">Idle expiry</dt>
              <dd className="text-right">
                <span className="font-medium">30 minutes</span>
                {expiresAt && <span className="block text-xs text-zinc-500">if idle, ends at {formatTime(expiresAt)}</span>}
              </dd>
            </div>
            <div className="flex justify-between gap-4 py-3">
              <dt className="text-zinc-500">Brute-force protection</dt>
              <dd className="text-right font-medium">5 attempts · 5 min lockout</dd>
            </div>
          </dl>
        </Card>
        <Card className="p-5">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-red-50 text-red-600">
              <Lock className="h-4 w-4" />
            </span>
            <div className="flex-1">
              <p className="text-sm font-semibold">Lock the console now</p>
              <p className="mt-0.5 text-[13px] text-zinc-500">Ends admin mode here and in the chat widget.</p>
            </div>
            <Button variant="danger" onClick={onLogout}>
              <LogOut className="h-4 w-4" /> Lock &amp; Log out
            </Button>
          </div>
        </Card>
      </div>

      <Card>
        <CardHeader title="Change admin password" description="Applies to the console and to chat sign-in." />
        <form onSubmit={change} className="space-y-4 p-5">
          <Field label="Current password" htmlFor="pw-current">
            <input id="pw-current" type="password" autoComplete="current-password" className={inputClass} value={current} onChange={(e) => setCurrent(e.target.value)} />
          </Field>
          <Field label="New password" htmlFor="pw-new">
            <input id="pw-new" type="password" autoComplete="new-password" className={inputClass} value={next} onChange={(e) => setNext(e.target.value)} />
          </Field>
          <Field label="Confirm new password" htmlFor="pw-confirm">
            <input id="pw-confirm" type="password" autoComplete="new-password" className={inputClass} value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          </Field>
          {result && (
            <p role={result.ok ? 'status' : 'alert'} className={`text-[13px] ${result.ok ? 'text-emerald-700' : 'text-red-600'}`}>
              {result.message}
            </p>
          )}
          <Button type="submit" disabled={busy}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            Update password
          </Button>
        </form>
      </Card>
    </div>
  );
}
