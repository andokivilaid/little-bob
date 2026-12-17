'use client';

import { useMemo, useState } from 'react';
import { CopyButton } from './CopySnippet';

type Framework = 'html' | 'next' | 'react' | 'static';
type Attr = 'data-api-base' | 'data-agent-redact' | 'data-agent-ignore';

const FRAMEWORKS: { id: Framework; label: string; file: string }[] = [
  { id: 'html', label: 'HTML', file: 'index.html' },
  { id: 'next', label: 'Next.js', file: 'app/layout.tsx' },
  { id: 'react', label: 'React', file: 'index.html' },
  { id: 'static', label: 'Static / CMS', file: 'footer code' },
];

const ATTRS: { id: Attr; title: string; detail: string }[] = [
  {
    id: 'data-agent-redact',
    title: 'Hide a value',
    detail: 'Add data-agent-redact="value" to a sensitive input. The assistant knows the field exists but never receives what is typed in it.',
  },
  {
    id: 'data-agent-ignore',
    title: 'Hide a section',
    detail: 'Anything inside an element with data-agent-ignore is left out of what the assistant reads, sees in screenshots and can click.',
  },
  {
    id: 'data-api-base',
    title: 'Use another host',
    detail: 'Serve the assistant from your own domain and embed it anywhere. Point data-api-base at the host that runs it.',
  },
];

const HOST = 'https://assistant.yoursite.com';

function scriptParts(on: Set<Attr>, jsx: boolean) {
  const parts = [`src="${HOST}/sdk/v1/widget.js"`, 'data-project-id="your-site-id"'];
  if (on.has('data-api-base')) parts.push(`data-api-base="${HOST}"`);
  if (!jsx) parts.unshift('defer');
  return parts;
}

function privacyLines(on: Set<Attr>, indent: string) {
  const lines: string[] = [];
  if (on.has('data-agent-redact')) lines.push(`${indent}<input name="apiKey" data-agent-redact="value" />`);
  if (on.has('data-agent-ignore')) lines.push(`${indent}<section data-agent-ignore>Internal notes</section>`);
  return lines;
}

function buildCode(fw: Framework, on: Set<Attr>): string {
  switch (fw) {
    case 'html':
      return [
        '<body>',
        '  <!-- your page -->',
        ...privacyLines(on, '  '),
        `  <script ${scriptParts(on, false).join(' ')}></script>`,
        '</body>',
      ].join('\n');
    case 'next':
      return [
        "import Script from 'next/script';",
        '',
        'export default function RootLayout({ children }) {',
        '  return (',
        '    <html lang="en">',
        '      <body>',
        '        {children}',
        ...privacyLines(on, '        '),
        '        <Script',
        ...scriptParts(on, true).map((p) => `          ${p}`),
        '          strategy="afterInteractive"',
        '        />',
        '      </body>',
        '    </html>',
        '  );',
        '}',
      ].join('\n');
    case 'react':
      return [
        '<!-- Vite or Create React App: index.html -->',
        '<body>',
        '  <div id="root"></div>',
        '  <script type="module" src="/src/main.tsx"></script>',
        ...privacyLines(on, '  '),
        `  <script ${scriptParts(on, false).join(' ')}></script>`,
        '</body>',
      ].join('\n');
    case 'static':
      return [
        '<!-- WordPress, Webflow, Squarespace, Shopify or plain HTML: -->',
        '<!-- paste into "custom code" / "footer scripts" -->',
        ...privacyLines(on, ''),
        `<script ${scriptParts(on, false).join(' ')}></script>`,
      ].join('\n');
  }
}

function Highlighted({ code }: { code: string }) {
  const tokens = code.split(/(data-[a-z-]+|"[^"]*"|'[^']*'|<!--.*?-->|<\/?[A-Za-z]+)/g);
  return (
    <>
      {tokens.map((t, i) => {
        if (!t) return null;
        let cls = 'text-white/80';
        if (t.startsWith('data-')) cls = 'text-[#93b4ff]';
        else if (t.startsWith('"') || t.startsWith("'")) cls = 'text-white';
        else if (t.startsWith('<!--')) cls = 'text-white/40';
        else if (t.startsWith('<')) cls = 'text-white/55';
        return (
          <span key={i} className={cls}>
            {t}
          </span>
        );
      })}
    </>
  );
}

export function SnippetShowcase() {
  const [fw, setFw] = useState<Framework>('html');
  const [on, setOn] = useState<Set<Attr>>(() => new Set<Attr>());

  const code = useMemo(() => buildCode(fw, on), [fw, on]);
  const file = FRAMEWORKS.find((f) => f.id === fw)?.file;

  const toggle = (attr: Attr) =>
    setOn((prev) => {
      const next = new Set(prev);
      if (next.has(attr)) next.delete(attr);
      else next.add(attr);
      return next;
    });

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] lg:gap-12">
      <div className="min-w-0 overflow-hidden rounded-[16px] bg-[#0B0D12]">
        <div className="flex items-center justify-between gap-3 border-b border-white/10 px-2 sm:px-3">
          <div className="flex overflow-x-auto [scrollbar-width:none]" role="tablist" aria-label="Framework">
            {FRAMEWORKS.map((f) => {
              const selected = f.id === fw;
              return (
                <button
                  key={f.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setFw(f.id)}
                  className={`relative whitespace-nowrap px-3 py-3.5 text-[13px] transition-colors ${selected ? 'text-white' : 'text-white/45 hover:text-white/80'}`}
                >
                  {f.label}
                  {selected && <span className="absolute inset-x-3 bottom-0 h-px bg-white" />}
                </button>
              );
            })}
          </div>
          <div className="flex shrink-0 items-center gap-3">
            <span className="hidden font-mono text-[11px] text-white/35 sm:inline">{file}</span>
            <CopyButton text={code} tone="dark" />
          </div>
        </div>
        <pre className="code-literal min-h-[230px] whitespace-pre-wrap p-5 font-mono text-[12.5px] leading-6 [overflow-wrap:anywhere] sm:p-6">
          <code>
            <Highlighted code={code} />
          </code>
        </pre>
      </div>

      <div className="min-w-0">
        <p className="font-mono text-xs text-[#525866]">Optional attributes</p>
        <ul className="mt-4 border-t border-[#E4E6EB]">
          {ATTRS.map((a) => {
            const isOn = on.has(a.id);
            return (
              <li key={a.id} className="border-b border-[#E4E6EB]">
                <button type="button" aria-pressed={isOn} onClick={() => toggle(a.id)} className="group flex w-full items-start gap-4 py-5 text-left">
                  <span
                    className={`mt-0.5 flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-[5px] border transition ${
                      isOn ? 'border-[#1D4ED8] bg-[#1D4ED8]' : 'border-[#C9CDD4] bg-white group-hover:border-[#0B0D12]'
                    }`}
                    aria-hidden
                  >
                    {isOn && (
                      <svg viewBox="0 0 12 12" className="h-2.5 w-2.5" fill="none" stroke="white" strokeWidth="2">
                        <path d="M2.5 6.2l2.3 2.3 4.7-5" />
                      </svg>
                    )}
                  </span>
                  <span className="min-w-0">
                    <span className="flex flex-wrap items-baseline gap-x-3">
                      <span className="text-[15px] font-medium text-[#0B0D12]">{a.title}</span>
                      <span className="font-mono text-xs text-[#525866]">{a.id}</span>
                    </span>
                    <span className="mt-1.5 block text-sm leading-relaxed text-[#525866]">{a.detail}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
