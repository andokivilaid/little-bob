'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';

export default function Console() {
  const [status, setStatus] = useState("idle");
  const [data, setData] = useState<any>(null);
  const [copyText, setCopyText] = useState("Copy Snippet");

  const fetchOverview = async () => {
    try {
      const res = await fetch('/api/v1/admin/overview');
      setData(await res.json());
    } catch {}
  };

  useEffect(() => {
    let active = true;
    fetch('/api/v1/admin/overview')
      .then(res => res.json())
      .then(json => {
        if (active) setData(json);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const crawl = async () => {
    setStatus("crawling");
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
      setStatus("failed");
    }
  };

  return (
    <div className="max-w-5xl mx-auto p-8 pb-36">
      <h1 className="text-3xl font-bold mb-8">Owner Console</h1>
      
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8 mb-12">
        <div className="bg-white p-6 border rounded-lg shadow-sm">
          <h2 className="text-xl font-semibold mb-4">Installation</h2>
          <p className="text-sm text-gray-600 mb-2">Include this snippet in your layout:</p>
          <pre className="bg-gray-100 p-3 rounded text-sm overflow-x-auto">
            {`<script defer src="/sdk/v1/widget.js" data-project-id="site_demo_nordic_travel"></script>`}
          </pre>
          <button className="mt-4 bg-gray-200 hover:bg-gray-300 px-4 py-2 rounded text-sm font-medium" onClick={() => {
            navigator.clipboard.writeText(`<script defer src="/sdk/v1/widget.js" data-project-id="site_demo_nordic_travel"></script>`);
            setCopyText("✓ Copied!");
            setTimeout(() => setCopyText("Copy Snippet"), 2500);
          }}>{copyText}</button>
          
          {data && (
            <div className="mt-6 pt-6 border-t">
              <h3 className="text-sm font-semibold mb-2">Active Model</h3>
              <p className="text-sm text-gray-800">
                <strong>{data.modelName}</strong>
              </p>
            </div>
          )}
        </div>
        
        {data && (
        <div className="bg-white p-6 border rounded-lg shadow-sm">
          <h2 className="text-xl font-semibold mb-4">Widget Configuration</h2>
          <div className="space-y-2 text-sm text-gray-700">
            <div className="flex justify-between border-b pb-1">
              <span>Title</span> <strong>{data.config?.widgetTitle}</strong>
            </div>
            <div className="flex justify-between border-b pb-1">
              <span>Brand Color</span> 
              <div className="flex items-center gap-2">
                <span className="w-4 h-4 rounded-full border" style={{backgroundColor: data.config?.brandColor || '#2563eb'}}></span>
                <strong>{data.config?.brandColor || '#2563eb'}</strong>
              </div>
            </div>
            <div className="flex justify-between border-b pb-1">
              <span>Animated Cursor</span> <strong>{data.config?.animatedCursor !== false ? 'Yes' : 'No'}</strong>
            </div>
            <div className="flex justify-between border-b pb-1">
              <span>Cursor Speed</span> <strong className="capitalize">{data.config?.cursorSpeed || 'normal'}</strong>
            </div>
            <div className="flex justify-between border-b pb-1">
              <span>Voice</span> <strong>{data.config?.voiceEnabled !== false ? (data.config?.autoSpeak ? 'Enabled (Auto-Speak)' : 'Enabled') : 'Disabled'}</strong>
            </div>
            <div className="flex justify-between border-b pb-1">
              <span>Gemini File Search Store</span> <strong className="truncate max-w-[140px]" title={data.fileSearchStoreName || 'Not provisioned'}>{data.fileSearchEnabled ? (data.fileSearchStoreName ? 'Active' : 'Ready') : 'Disabled'}</strong>
            </div>
            <div className="flex justify-between border-b pb-1">
              <span>Require Confirm</span> <strong>{data.config?.requireConfirmation !== false ? 'Yes' : 'No'}</strong>
            </div>
            <div className="flex justify-between border-b pb-1">
              <span>Exclude Selectors</span> <strong className="truncate max-w-[120px]" title={data.config?.excludeSelectors}>{data.config?.excludeSelectors || 'none'}</strong>
            </div>
            <div className="flex justify-between">
              <span>Redact Selectors</span> <strong className="truncate max-w-[120px]" title={data.config?.redactSelectors}>{data.config?.redactSelectors || 'none'}</strong>
            </div>
          </div>
        </div>
        )}

        <div className="bg-white p-6 border rounded-lg shadow-sm">
          <h2 className="text-xl font-semibold mb-4">Knowledge Base</h2>
          <p className="text-sm text-gray-600 mb-4">Index public pages so the agent can answer questions.</p>
          <button 
            onClick={crawl} 
            disabled={status === 'crawling'}
            className="bg-blue-600 hover:bg-blue-700 disabled:bg-blue-300 text-white px-4 py-2 rounded text-sm font-medium"
          >
            {status === 'crawling' ? 'Indexing...' : 'Index public website'}
          </button>
          {status === 'ready' && <span className="ml-4 text-green-600 text-sm">✓ Indexed successfully</span>}
        </div>
      </div>
      
      {data && (
        <>
          <h2 className="text-2xl font-bold mb-4">Indexed Sources</h2>
          <div className="overflow-x-auto mb-12">
            <table className="w-full border-collapse">
              <thead>
                <tr className="bg-gray-50 border-b text-left">
                  <th className="p-3 font-medium text-gray-600 text-sm">Title</th>
                  <th className="p-3 font-medium text-gray-600 text-sm">URL</th>
                  <th className="p-3 font-medium text-gray-600 text-sm">Edition</th>
                  <th className="p-3 font-medium text-gray-600 text-sm">Hash</th>
                </tr>
              </thead>
              <tbody>
                {data.sources.map((s: any) => (
                  <tr key={s.sourceId} className="border-b">
                    <td className="p-3 text-sm">{s.title}</td>
                    <td className="p-3 text-sm text-blue-600">{s.url}</td>
                    <td className="p-3 text-sm">{s.edition}</td>
                    <td className="p-3 text-sm text-gray-400 font-mono text-xs">{s.hash.substring(0, 12)}...</td>
                  </tr>
                ))}
                {data.sources.length === 0 && (
                  <tr><td colSpan={4} className="p-4 text-center text-gray-500">No sources indexed yet.</td></tr>
                )}
              </tbody>
            </table>
          </div>

          <h2 className="text-2xl font-bold mb-4">Recent Action Logs</h2>
          <div className="mb-8 max-h-72 overflow-y-auto rounded-lg border border-slate-200">
            <table className="w-full border-collapse">
              <thead className="sticky top-0 z-10">
                <tr className="bg-gray-50 border-b text-left">
                  <th className="p-3 font-medium text-gray-600 text-sm">Timestamp</th>
                  <th className="p-3 font-medium text-gray-600 text-sm">Action ID</th>
                  <th className="p-3 font-medium text-gray-600 text-sm">Summary</th>
                </tr>
              </thead>
              <tbody>
                {data.logs.slice(-15).reverse().map((l: any) => (
                  <tr key={l.logId} className="border-b">
                    <td className="p-3 text-sm text-gray-500">{new Date(l.timestamp).toLocaleString()}</td>
                    <td className="p-3 text-sm font-mono text-xs">{l.action}</td>
                    <td className="p-3 text-sm">{l.summary}</td>
                  </tr>
                ))}
                {data.logs.length === 0 && (
                  <tr><td colSpan={3} className="p-4 text-center text-gray-500">No recent actions.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}
      <Link href="/" className="text-blue-600 hover:underline">&larr; Back home</Link>
    </div>
  );
}
