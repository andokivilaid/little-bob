'use client';
import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

const INSTALL_SNIPPET = `<script defer src="/sdk/v1/widget.js" data-project-id="website_agent_site"></script>`;

export default function Console() {
  const router = useRouter();
  const [authChecked, setAuthChecked] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [status, setStatus] = useState('idle');
  const [data, setData] = useState<any>(null);
  const [copyText, setCopyText] = useState('Copy Snippet');

  const fetchOverview = useCallback(async () => {
    try {
      const res = await fetch('/api/v1/admin/overview');
      if (res.ok) {
        setData(await res.json());
      }
    } catch {
      // Ignore transient fetch errors
    }
  }, []);

  useEffect(() => {
    let active = true;
    const sessionId = typeof window !== 'undefined' ? sessionStorage.getItem('agent_session_id') || '' : '';

    fetch('/api/v1/admin/auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'status', sessionId }),
    })
      .then(res => res.json())
      .then(json => {
        if (!active) return;
        const authed = Boolean(json?.authenticated);
        setIsAdmin(authed);
        setAuthChecked(true);
        if (authed) {
          fetch('/api/v1/admin/overview')
            .then(r => (r.ok ? r.json() : null))
            .then(d => {
              if (active && d) setData(d);
            })
            .catch(() => {});
        }
      })
      .catch(() => {
        if (active) {
          setIsAdmin(false);
          setAuthChecked(true);
        }
      });

    const handleAdminChange = (e: Event) => {
      const detail = (e as CustomEvent<{ isAdmin?: boolean }>).detail;
      if (detail?.isAdmin === false) {
        setData(null);
        setIsAdmin(false);
        router.replace('/');
      } else if (detail?.isAdmin === true) {
        setIsAdmin(true);
        setAuthChecked(true);
        fetchOverview();
      }
    };

    window.addEventListener('website-agent:admin-change', handleAdminChange);
    return () => {
      active = false;
      window.removeEventListener('website-agent:admin-change', handleAdminChange);
    };
  }, [fetchOverview, router]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password.trim()) return;
    setAuthLoading(true);
    setAuthError('');
    try {
      let sessionId = sessionStorage.getItem('agent_session_id') || '';
      if (!sessionId) {
        const sRes = await fetch('/api/v1/sessions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ projectId: 'website_agent_site' }),
        });
        if (sRes.ok) {
          const sData = await sRes.json();
          sessionId = sData.sessionId || '';
          if (sessionId) sessionStorage.setItem('agent_session_id', sessionId);
        }
      }

      const res = await fetch('/api/v1/admin/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'login', sessionId, password: password.trim() }),
      });
      const json = await res.json();
      if (res.ok && json?.authenticated) {
        setPassword('');
        setIsAdmin(true);
        (window as any).WebsiteAgent?.ui?.setAdminState(true);
        await fetchOverview();
      } else {
        setAuthError(json?.error || 'Incorrect password. Please try again.');
      }
    } catch {
      setAuthError('Unable to verify password. Please try again.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    const sessionId = sessionStorage.getItem('agent_session_id') || '';
    try {
      await fetch('/api/v1/admin/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'logout', sessionId }),
      });
    } catch {
      // Ignore network error on logout
    }
    setData(null);
    setIsAdmin(false);
    (window as any).WebsiteAgent?.ui?.setAdminState(false);
    router.replace('/');
  };

  const crawl = async () => {
    setStatus('crawling');
    try {
      const res = await fetch('/api/v1/admin/crawl-jobs', { method: 'POST' });
      const job = await res.json();

      const poll = setInterval(async () => {
        const check = await fetch(`/api/v1/admin/crawl-jobs/${job.jobId}`);
        const checkedJob = await check.json();
        if (checkedJob.status === 'ready' || checkedJob.status === 'failed') {
          setStatus(checkedJob.status);
          clearInterval(poll);
          fetchOverview();
        }
      }, 1000);
    } catch {
      setStatus('failed');
    }
  };

  if (!authChecked) {
    return (
      <div className="min-h-screen bg-[#FAF9F7] text-[#0B0D12] flex items-center justify-center px-6">
        <div className="text-sm text-[#525866] font-medium">Checking admin access...</div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-[#FAF9F7] text-[#0B0D12] flex items-center justify-center px-6">
        <div className="w-full max-w-md bg-white border border-[#E4E6EB] rounded-2xl p-8">
          <p className="text-xs font-mono uppercase tracking-[0.14em] text-[#525866] mb-2">Protected Area</p>
          <h1 className="text-2xl font-bold tracking-[-0.025em] text-[#0B0D12] mb-2">Admin Access Required</h1>
          <p className="text-sm text-[#525866] mb-6">
            Sign in with your admin password to view live widget settings, indexed pages, and action logs.
          </p>
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label htmlFor="console-password" className="block text-xs font-medium text-[#525866] mb-1.5">
                Admin Password
              </label>
              <input
                id="console-password"
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="Enter password"
                autoComplete="current-password"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E4E6EB] bg-[#FAF9F7] text-sm text-[#0B0D12] focus:outline-none focus:border-[#1D4ED8] focus:bg-white"
              />
            </div>
            {authError && (
              <div role="alert" className="text-xs font-medium text-[#dc2626]">
                {authError}
              </div>
            )}
            <button
              type="submit"
              disabled={authLoading}
              className="w-full bg-[#0B0D12] hover:bg-[#1D4ED8] disabled:opacity-50 text-white py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer"
            >
              {authLoading ? 'Verifying...' : 'Unlock Admin Console'}
            </button>
          </form>
          <div className="mt-6 pt-5 border-t border-[#E4E6EB] text-center">
            <Link href="/" className="text-sm font-medium text-[#525866] hover:text-[#1D4ED8] transition-colors">
              &larr; Back to site
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF9F7] text-[#0B0D12]">
      <div className="max-w-6xl mx-auto px-6 py-12 pb-32">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-8 mb-10 border-b border-[#E4E6EB]">
          <div>
            <p className="text-xs font-mono uppercase tracking-[0.14em] text-[#525866] mb-2">Operator View</p>
            <h1 className="text-3xl font-bold tracking-[-0.03em] text-[#0B0D12]">Admin Console</h1>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#E4E6EB] bg-white text-sm font-medium text-[#0B0D12] hover:border-[#1D4ED8] hover:text-[#1D4ED8] transition-colors"
            >
              &larr; Back to site
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center px-4 py-2 rounded-lg border border-[#E4E6EB] bg-white text-sm font-medium text-[#dc2626] hover:bg-[#fef2f2] transition-colors cursor-pointer"
            >
              Log out
            </button>
          </div>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6 mb-12">
          <div className="bg-white p-6 border border-[#E4E6EB] rounded-xl">
            <h2 className="text-lg font-semibold mb-2 text-[#0B0D12]">Installation</h2>
            <p className="text-sm text-[#525866] mb-4">Include this single script tag in your site layout:</p>
            <pre className="bg-[#FAF9F7] border border-[#E4E6EB] p-3 rounded-lg text-xs font-mono text-[#0B0D12] overflow-x-auto">
              {INSTALL_SNIPPET}
            </pre>
            <button
              className="mt-4 bg-[#0B0D12] hover:bg-[#1D4ED8] text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer"
              onClick={() => {
                navigator.clipboard.writeText(INSTALL_SNIPPET);
                setCopyText('✓ Copied');
                setTimeout(() => setCopyText('Copy Snippet'), 2500);
              }}
            >
              {copyText}
            </button>

            {data && (
              <div className="mt-6 pt-5 border-t border-[#E4E6EB] flex items-center justify-between text-sm">
                <span className="text-[#525866]">AI Engine</span>
                <strong className="text-[#0B0D12]">{data.modelProvider === 'gemini' ? 'Active (Cloud)' : 'Active (Local)'}</strong>
              </div>
            )}
          </div>

          {data && (
            <div className="bg-white p-6 border border-[#E4E6EB] rounded-xl">
              <h2 className="text-lg font-semibold mb-4 text-[#0B0D12]">Live Widget Settings</h2>
              <div className="space-y-2.5 text-sm text-[#525866]">
                <div className="flex justify-between border-b border-[#E4E6EB] pb-2">
                  <span>Title</span>
                  <strong className="text-[#0B0D12]">{data.config?.widgetTitle || 'Assistant'}</strong>
                </div>
                <div className="flex justify-between border-b border-[#E4E6EB] pb-2">
                  <span>Brand Color</span>
                  <div className="flex items-center gap-2">
                    <span
                      className="w-4 h-4 rounded-full border border-[#E4E6EB]"
                      style={{ backgroundColor: data.config?.brandColor || '#1d4ed8' }}
                    />
                    <strong className="font-mono text-xs text-[#0B0D12]">{data.config?.brandColor || '#1d4ed8'}</strong>
                  </div>
                </div>
                <div className="flex justify-between border-b border-[#E4E6EB] pb-2">
                  <span>Animated Cursor</span>
                  <strong className="text-[#0B0D12]">{data.config?.animatedCursor !== false ? 'Yes' : 'No'}</strong>
                </div>
                <div className="flex justify-between border-b border-[#E4E6EB] pb-2">
                  <span>Cursor Speed</span>
                  <strong className="capitalize text-[#0B0D12]">{data.config?.cursorSpeed || 'normal'}</strong>
                </div>
                <div className="flex justify-between border-b border-[#E4E6EB] pb-2">
                  <span>Voice</span>
                  <strong className="text-[#0B0D12]">
                    {data.config?.voiceEnabled !== false ? (data.config?.autoSpeak ? 'Enabled (Auto-Speak)' : 'Enabled') : 'Disabled'}
                  </strong>
                </div>
                <div className="flex justify-between border-b border-[#E4E6EB] pb-2">
                  <span>Site Knowledge Index</span>
                  <strong className="text-[#0B0D12]" title={data.fileSearchStoreName || 'Ready'}>
                    {data.fileSearchEnabled ? (data.fileSearchStoreName ? 'Connected' : 'Ready') : 'Local Index'}
                  </strong>
                </div>
                <div className="flex justify-between border-b border-[#E4E6EB] pb-2">
                  <span>Require Confirm</span>
                  <strong className="text-[#0B0D12]">{data.config?.requireConfirmation !== false ? 'Yes' : 'No'}</strong>
                </div>
                <div className="flex justify-between border-b border-[#E4E6EB] pb-2">
                  <span>Exclude Selectors</span>
                  <strong className="truncate max-w-[140px] font-mono text-xs text-[#0B0D12]" title={data.config?.excludeSelectors}>
                    {data.config?.excludeSelectors || 'none'}
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span>Redact Selectors</span>
                  <strong className="truncate max-w-[140px] font-mono text-xs text-[#0B0D12]" title={data.config?.redactSelectors}>
                    {data.config?.redactSelectors || 'none'}
                  </strong>
                </div>
              </div>
            </div>
          )}

          <div className="bg-white p-6 border border-[#E4E6EB] rounded-xl">
            <h2 className="text-lg font-semibold mb-2 text-[#0B0D12]">Site Indexing</h2>
            <p className="text-sm text-[#525866] mb-5">
              Index public pages on this site so the assistant can answer questions with links to your content.
            </p>
            <button
              onClick={crawl}
              disabled={status === 'crawling'}
              className="bg-[#1D4ED8] hover:bg-[#1e40af] disabled:opacity-50 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer"
            >
              {status === 'crawling' ? 'Indexing...' : 'Index public website'}
            </button>
            {status === 'ready' && <span className="ml-3 text-[#059669] text-sm font-medium">✓ Indexed</span>}
          </div>
        </div>

        {data && (
          <>
            <h2 className="text-xl font-semibold mb-4 text-[#0B0D12]">Indexed Pages & Files</h2>
            <div className="overflow-x-auto mb-12 bg-white border border-[#E4E6EB] rounded-xl">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="bg-[#FAF9F7] border-b border-[#E4E6EB] text-left">
                    <th className="p-3.5 font-medium text-[#525866] text-xs uppercase tracking-wider">Title</th>
                    <th className="p-3.5 font-medium text-[#525866] text-xs uppercase tracking-wider">URL</th>
                    <th className="p-3.5 font-medium text-[#525866] text-xs uppercase tracking-wider">Edition</th>
                    <th className="p-3.5 font-medium text-[#525866] text-xs uppercase tracking-wider">Hash</th>
                  </tr>
                </thead>
                <tbody>
                  {data.sources.map((s: any) => (
                    <tr key={s.sourceId} className="border-b border-[#E4E6EB] last:border-b-0">
                      <td className="p-3.5 text-sm font-medium text-[#0B0D12]">{s.title}</td>
                      <td className="p-3.5 text-sm text-[#1D4ED8] font-mono text-xs">{s.url}</td>
                      <td className="p-3.5 text-sm text-[#525866]">{s.edition}</td>
                      <td className="p-3.5 text-xs text-[#525866] font-mono">{s.hash.substring(0, 12)}...</td>
                    </tr>
                  ))}
                  {data.sources.length === 0 && (
                    <tr>
                      <td colSpan={4} className="p-6 text-center text-sm text-[#525866]">
                        No pages indexed yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <h2 className="text-xl font-semibold mb-4 text-[#0B0D12]">Recent Action Logs</h2>
            <div className="mb-8 max-h-72 overflow-y-auto rounded-xl border border-[#E4E6EB] bg-white">
              <table className="w-full border-collapse">
                <thead className="sticky top-0 z-10">
                  <tr className="bg-[#FAF9F7] border-b border-[#E4E6EB] text-left">
                    <th className="p-3.5 font-medium text-[#525866] text-xs uppercase tracking-wider">Timestamp</th>
                    <th className="p-3.5 font-medium text-[#525866] text-xs uppercase tracking-wider">Action</th>
                    <th className="p-3.5 font-medium text-[#525866] text-xs uppercase tracking-wider">Summary</th>
                  </tr>
                </thead>
                <tbody>
                  {data.logs.slice(-15).reverse().map((l: any) => (
                    <tr key={l.logId} className="border-b border-[#E4E6EB] last:border-b-0">
                      <td className="p-3.5 text-sm text-[#525866]">{new Date(l.timestamp).toLocaleString()}</td>
                      <td className="p-3.5 font-mono text-xs text-[#0B0D12]">{l.action}</td>
                      <td className="p-3.5 text-sm text-[#0B0D12]">{l.summary}</td>
                    </tr>
                  ))}
                  {data.logs.length === 0 && (
                    <tr>
                      <td colSpan={3} className="p-6 text-center text-sm text-[#525866]">
                        No recent actions.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
