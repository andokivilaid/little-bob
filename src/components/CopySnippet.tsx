'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, Copy } from 'lucide-react';

/** Copies text to the clipboard and returns a short-lived `copied` flag. */
export function useCopy(timeout = 1800) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const area = document.createElement('textarea');
      area.value = text;
      document.body.appendChild(area);
      area.select();
      document.execCommand('copy');
      area.remove();
    }
    setCopied(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), timeout);
  };

  return { copied, copy };
}

export function CopyButton({
  text,
  label = 'Copy',
  tone = 'light',
  className = '',
}: {
  text: string;
  label?: string;
  tone?: 'light' | 'dark';
  className?: string;
}) {
  const { copied, copy } = useCopy();
  const styles =
    tone === 'dark'
      ? 'border-white/15 text-white/80 hover:bg-white/10 hover:text-white'
      : 'border-[#E4E6EB] bg-white text-[#0B0D12] hover:border-[#0B0D12]';
  return (
    <button
      type="button"
      onClick={() => copy(text)}
      aria-label={copied ? 'Copied' : label}
      className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-[8px] border px-3 text-xs font-medium transition ${styles} ${className}`}
    >
      {copied ? <Check className="h-3.5 w-3.5 text-[#1D4ED8]" aria-hidden /> : <Copy className="h-3.5 w-3.5" aria-hidden />}
      {copied ? 'Copied' : label}
    </button>
  );
}

/** One-line install bar: the snippet and a copy button. */
export function CopySnippet({ snippet }: { snippet: string }) {
  return (
    <div className="flex items-center gap-3 rounded-[12px] border border-[#E4E6EB] bg-white py-2 pl-4 pr-2">
      <code className="code-literal min-w-0 flex-1 overflow-x-auto whitespace-nowrap font-mono text-[12.5px] text-[#525866] [scrollbar-width:none]">
        {snippet}
      </code>
      <CopyButton text={snippet} />
    </div>
  );
}
