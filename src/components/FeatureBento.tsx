'use client';

import Image from 'next/image';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion, useScroll, useTransform } from 'framer-motion';
import { Clipboard, Mic, Paperclip } from 'lucide-react';

type Speed = 'instant' | 'fast' | 'normal' | 'slow';
/** Same durations as the widget cursor (src/sdk/cursor.ts). */
const SPEED_MS: Record<Speed, number> = { instant: 0, fast: 320, normal: 750, slow: 1450 };
const SPEED_LABEL: Record<Speed, string> = { instant: 'Instant', fast: 'Fast', normal: 'Normal', slow: 'Slow' };

function Card({ children, className = '', delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  return (
    <motion.article
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-60px' }}
      transition={{ duration: 0.7, delay, ease: [0.22, 1, 0.36, 1] }}
      className={`group flex min-w-0 flex-col rounded-[18px] border border-[#E4E6EB] bg-white ${className}`}
    >
      {children}
    </motion.article>
  );
}

function Copy({ title, body }: { title: string; body: string }) {
  return (
    <div>
      <h3 className="tracking-display text-[22px] font-semibold leading-tight">{title}</h3>
      <p className="mt-2.5 max-w-md text-[15px] leading-relaxed text-[#525866]">{body}</p>
    </div>
  );
}

/** Dark studio inset with a render, scroll parallax and a hover zoom. */
function StudioInset({ src, children }: { src: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  const imageY = useTransform(scrollYProgress, [0, 1], ['-7%', '7%']);
  const layerY = useTransform(scrollYProgress, [0, 1], [26, -26]);

  return (
    <div ref={ref} className="relative aspect-[16/10] overflow-hidden rounded-[13px] bg-[#0B0D12]" aria-hidden="true" data-agent-ignore>
      <motion.div style={{ y: imageY }} className="absolute -inset-y-[9%] inset-x-0 transition-transform duration-700 ease-out group-hover:scale-[1.04]">
        <Image src={src} alt="" fill sizes="(min-width: 1024px) 700px, 100vw" className="object-cover" />
      </motion.div>
      <div className="absolute inset-0 bg-gradient-to-t from-[#0B0D12]/60 via-transparent to-transparent" />
      <motion.div style={{ y: layerY }} className="absolute inset-0">
        {children}
      </motion.div>
    </div>
  );
}

/* ---------- Knows every page ---------- */

function KnowledgeCard() {
  return (
    <Card className="p-3 lg:col-span-7">
      <StudioInset src="/images/layer-rag.jpg">
        <div className="frost absolute bottom-[8%] left-[6%] w-[min(78%,340px)] rounded-[12px] p-3.5 text-white shadow-2xl shadow-black/40">
          <p className="text-[11px] text-white/60">Visitor</p>
          <p className="mt-0.5 text-[13px]">Can I use it on WordPress?</p>
          <div className="my-2.5 h-px bg-white/15" />
          <p className="text-[11px] text-white/60">Little Bob</p>
          <p className="mt-0.5 text-[13px] leading-snug">Yes. Paste the script into your footer scripts. Step-by-step guide below.</p>
          <div className="mt-2.5 flex flex-wrap gap-1.5 font-mono text-[10.5px]">
            <span className="rounded-[5px] bg-white/90 px-1.5 py-0.5 text-[#0B0D12]">/#how-it-works</span>
            <span className="rounded-[5px] bg-white/90 px-1.5 py-0.5 text-[#0B0D12]">/#faq</span>
          </div>
        </div>
      </StudioInset>
      <div className="p-4 pt-6 sm:p-6">
        <Copy
          title="Knows every page on your site"
          body="It reads your site on its own and learns from documents you add. Answers come from your content, with links to the exact page."
        />
      </div>
    </Card>
  );
}

/* ---------- Cursor speed ---------- */

const TRACK = [
  { x: 6, y: 18, label: 'Pricing' },
  { x: 54, y: 30, label: 'Email' },
  { x: 14, y: 62, label: 'Pro plan' },
  { x: 62, y: 70, label: 'Submit' },
];

function CursorCard() {
  const [speed, setSpeed] = useState<Speed>('normal');
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setIdx((i) => (i + 1) % TRACK.length), SPEED_MS[speed] + 900);
    return () => clearInterval(id);
  }, [speed]);

  const t = TRACK[idx];

  return (
    <Card className="p-4 sm:p-6 lg:col-span-5" delay={0.06}>
      <Copy
        title="Acts where visitors can follow"
        body="It opens pages, scrolls, clicks and fills fields with a visible pointer, so people always see what it is doing."
      />
      <div className="relative mt-6 flex-1 overflow-hidden rounded-[12px] border border-[#E4E6EB] bg-[#FAF9F7] min-h-[190px]" aria-hidden="true" data-agent-ignore>
        {TRACK.map((n, i) => (
          <div
            key={n.label}
            className={`absolute rounded-[7px] border bg-white px-2.5 py-1 text-[12px] transition-all duration-300 ${
              i === idx ? 'border-[#1D4ED8] text-[#0B0D12] shadow-[0_0_0_3px_rgba(29,78,216,0.12)]' : 'border-[#E4E6EB] text-[#525866]'
            }`}
            style={{ left: `${n.x}%`, top: `${n.y}%` }}
          >
            {n.label}
          </div>
        ))}
        <motion.div
          className="absolute z-10"
          animate={{ left: `${t.x + 12}%`, top: `${t.y + 9}%` }}
          transition={speed === 'instant' ? { duration: 0 } : { duration: SPEED_MS[speed] / 1000, ease: [0.4, 0, 0.2, 1] }}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" className="drop-shadow-[0_3px_6px_rgba(11,13,18,0.25)]">
            <path d="M3 2l17 8.5-7.2 1.9 4 7.4-3 1.6-4-7.4L4.4 19z" fill="#1D4ED8" stroke="white" strokeWidth="1.5" strokeLinejoin="round" />
          </svg>
        </motion.div>
      </div>
      <div className="mt-4 flex items-center justify-between gap-3">
        <div className="inline-flex rounded-[10px] border border-[#E4E6EB] p-0.5" role="radiogroup" aria-label="Cursor speed">
          {(Object.keys(SPEED_MS) as Speed[]).map((s) => (
            <button
              key={s}
              type="button"
              role="radio"
              aria-checked={speed === s}
              onClick={() => setSpeed(s)}
              className={`rounded-[8px] px-2.5 py-1.5 text-[13px] transition ${speed === s ? 'bg-[#0B0D12] text-white' : 'text-[#525866] hover:text-[#0B0D12]'}`}
            >
              {SPEED_LABEL[s]}
            </button>
          ))}
        </div>
        <span className="font-mono text-xs text-[#525866]">{SPEED_MS[speed]} ms</span>
      </div>
    </Card>
  );
}

/* ---------- Admin by chat ---------- */

function AdminCard() {
  const [phase, setPhase] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setPhase((p) => (p + 1) % 4), 1900);
    return () => clearInterval(id);
  }, []);

  const accent = phase >= 2 ? '#059669' : '#1D4ED8';

  return (
    <Card className="p-4 sm:p-6 lg:col-span-5" delay={0.04}>
      <Copy
        title="Set it up by talking to it"
        body="Type your admin password in the chat. Then change the pointer speed, colours, title, microphone input and instructions in plain words."
      />
      <div className="mt-6 flex-1 rounded-[12px] border border-[#E4E6EB] bg-[#FAF9F7] p-3.5" aria-hidden="true" data-agent-ignore>
        <div className="min-h-[132px] space-y-2.5">
          <AnimatePresence>
            {phase >= 1 && (
              <motion.p
                key="u"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="ml-8 rounded-[10px] bg-[#0B0D12] px-3 py-2 text-[13px] leading-snug text-white"
              >
                my password is ••••••••, make cursor fast and brand color #059669
              </motion.p>
            )}
            {phase >= 2 && (
              <motion.p
                key="a"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="mr-8 rounded-[10px] border border-[#E4E6EB] bg-white px-3 py-2 text-[13px] leading-snug text-[#0B0D12]"
              >
                Admin mode on. Cursor is now fast and the brand colour is <span className="font-mono">#059669</span>.
              </motion.p>
            )}
          </AnimatePresence>
        </div>
        <div className="mt-3 flex items-center justify-between border-t border-[#E4E6EB] pt-3">
          <span className="text-[12px] text-[#525866]">Widget colour</span>
          <span className="flex items-center gap-2">
            <motion.span className="h-4 w-4 rounded-[5px]" animate={{ backgroundColor: accent }} transition={{ duration: 0.5 }} />
            <span className="font-mono text-[12px] text-[#0B0D12]">{accent}</span>
          </span>
        </div>
      </div>
    </Card>
  );
}

/* ---------- Vision ---------- */

function VisionCard() {
  return (
    <Card className="p-3 lg:col-span-7" delay={0.08}>
      <StudioInset src="/images/layer-vision.jpg">
        <motion.div
          className="absolute inset-x-[6%] h-px bg-white/80 shadow-[0_0_12px_2px_rgba(255,255,255,0.5)]"
          animate={{ top: ['14%', '84%', '14%'] }}
          transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
        />
        <div className="absolute inset-[6%]">
          {['left-0 top-0 border-l border-t', 'right-0 top-0 border-r border-t', 'left-0 bottom-0 border-l border-b', 'right-0 bottom-0 border-r border-b'].map((c) => (
            <span key={c} className={`absolute h-6 w-6 border-white/90 ${c}`} />
          ))}
        </div>
        <div className="frost absolute right-[8%] top-[10%] rounded-[10px] px-3 py-2 text-white">
          <p className="font-mono text-[10.5px] text-white/70">screenshot</p>
          <p className="text-[12px]">1440 × 900 · private areas hidden</p>
        </div>
      </StudioInset>
      <div className="p-4 pt-6 sm:p-6">
        <Copy
          title="Sees what the visitor sees"
          body="When words are not enough, it takes a screenshot of the live page and reasons about layout, charts and what is on screen."
        />
      </div>
    </Card>
  );
}

/* ---------- Voice + files ---------- */

const BARS = [0.35, 0.6, 0.9, 0.5, 0.75, 1, 0.65, 0.4, 0.8, 0.55, 0.95, 0.45, 0.7, 0.3, 0.6, 0.85, 0.5, 0.35, 0.7, 0.45];

function VoiceCard() {
  return (
    <Card className="p-4 sm:p-6 lg:col-span-12" delay={0.04}>
      <div className="grid gap-8 md:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)] md:items-center">
        <Copy
          title="Listens and takes files"
          body="Visitors can ask with their voice through the microphone instead of typing. They can also drop a file into the chat or paste a screenshot."
        />
        <div className="grid gap-3 sm:grid-cols-3" aria-hidden="true" data-agent-ignore>
          <div className="flex items-center gap-3 rounded-[12px] border border-[#E4E6EB] bg-[#FAF9F7] px-3.5 py-3">
            <Mic className="h-4 w-4 shrink-0 text-[#1D4ED8]" />
            <div className="flex h-7 flex-1 items-center gap-[3px]">
              {BARS.map((h, i) => (
                <motion.span
                  key={i}
                  className="w-[3px] flex-1 rounded-full bg-[#0B0D12]"
                  animate={{ height: [`${h * 30}%`, `${h * 100}%`, `${h * 45}%`] }}
                  transition={{ duration: 0.9 + (i % 4) * 0.15, repeat: Infinity, repeatType: 'mirror', ease: 'easeInOut' }}
                />
              ))}
            </div>
          </div>
          <div className="flex items-center gap-3 rounded-[12px] border border-dashed border-[#C9CDD4] bg-white px-3.5 py-3">
            <Paperclip className="h-4 w-4 shrink-0 text-[#0B0D12]" />
            <div className="min-w-0">
              <p className="truncate text-[13px] font-medium">pricing.pdf</p>
              <p className="text-[11px] text-[#525866]">Dropped into chat</p>
            </div>
          </div>
          <div className="flex items-center gap-3 rounded-[12px] border border-[#E4E6EB] bg-white px-3.5 py-3">
            <Clipboard className="h-4 w-4 shrink-0 text-[#0B0D12]" />
            <div className="min-w-0">
              <p className="text-[13px] font-medium">
                <kbd className="font-mono">⌘V</kbd> screenshot
              </p>
              <p className="text-[11px] text-[#525866]">Pasted from clipboard</p>
            </div>
          </div>
        </div>
      </div>
    </Card>
  );
}

export function FeatureBento() {
  return (
    <div className="grid gap-5 lg:grid-cols-12">
      <KnowledgeCard />
      <CursorCard />
      <AdminCard />
      <VisionCard />
      <VoiceCard />
    </div>
  );
}
