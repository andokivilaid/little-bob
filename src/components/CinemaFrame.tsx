'use client';

import Image from 'next/image';
import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { AnimatePresence, motion, useMotionValue, useReducedMotion, useScroll, useSpring, useTransform } from 'framer-motion';
import { Check } from 'lucide-react';

type Target = 'name' | 'plan' | 'date' | 'heading' | 'submit' | 'chat';

const STEPS: { target: Target; message: string }[] = [
  { target: 'name', message: 'Typing the name: Alex Rivera' },
  { target: 'plan', message: 'Selecting the Pro plan' },
  { target: 'date', message: 'Setting launch date to 1 July 2026' },
  { target: 'heading', message: 'Taking a screenshot to check the form' },
  { target: 'submit', message: 'Submitting the request' },
  { target: 'chat', message: 'Done. Your request is in — reference on the page.' },
];

/**
 * Decorative "cinema frame": a dark studio render with frosted UI layers on top
 * and an animated pointer that fills a form by itself.
 */
export function CinemaFrame() {
  const reduceMotion = useReducedMotion();
  const wrapRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const targets = useRef<Partial<Record<Target, HTMLElement | null>>>({});

  const [step, setStep] = useState(-1);
  const [cycle, setCycle] = useState(0);
  const [cursor, setCursor] = useState({ x: 86, y: 90 });

  useEffect(() => {
    let i = -1;
    const advance = () => {
      i = (i + 1) % STEPS.length;
      if (i === 0) setCycle((c) => c + 1);
      const stage = stageRef.current;
      const el = targets.current[STEPS[i].target];
      if (stage && el) {
        const s = stage.getBoundingClientRect();
        const r = el.getBoundingClientRect();
        if (s.width > 0 && s.height > 0) {
          setCursor({
            x: ((r.left + r.width * 0.72 - s.left) / s.width) * 100,
            y: ((r.top + r.height * 0.62 - s.top) / s.height) * 100,
          });
        }
      }
      setStep(i);
    };
    const first = setTimeout(advance, 800);
    const id = setInterval(advance, 2000);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, []);

  // Depth: each layer moves at its own scroll rate.
  const { scrollYProgress } = useScroll({ target: wrapRef, offset: ['start end', 'end start'] });
  const imageY = useTransform(scrollYProgress, [0, 1], ['-6%', '6%']);
  const windowY = useTransform(scrollYProgress, [0, 1], [18, -18]);
  const chatY = useTransform(scrollYProgress, [0, 1], [44, -44]);

  // Depth: gentle pointer tilt.
  const rx = useMotionValue(0);
  const ry = useMotionValue(0);
  const rotateX = useSpring(rx, { stiffness: 110, damping: 20 });
  const rotateY = useSpring(ry, { stiffness: 110, damping: 20 });
  const onMove = (e: MouseEvent<HTMLDivElement>) => {
    if (reduceMotion) return;
    const r = e.currentTarget.getBoundingClientRect();
    ry.set(((e.clientX - r.left) / r.width - 0.5) * 5);
    rx.set(-((e.clientY - r.top) / r.height - 0.5) * 4);
  };
  const onLeave = () => {
    rx.set(0);
    ry.set(0);
  };

  const reached = (n: number) => step >= n;
  const active = step >= 0 ? STEPS[step].target : null;
  const focus = (t: Target) => (active === t ? 'border-[#1D4ED8] shadow-[0_0_0_3px_rgba(29,78,216,0.15)]' : 'border-[#E4E6EB]');

  return (
    <div ref={wrapRef} onMouseMove={onMove} onMouseLeave={onLeave} className="[perspective:1600px]" aria-hidden="true" data-agent-ignore>
      <motion.div
        ref={stageRef}
        style={{ rotateX, rotateY }}
        className="relative aspect-[5/4.4] w-full overflow-hidden rounded-[22px] bg-[#0B0D12] shadow-[0_40px_80px_-40px_rgba(11,13,18,0.55)] ring-1 ring-black/5 sm:aspect-[5/4]"
      >
        {/* Layer 1: studio render */}
        <motion.div style={{ y: imageY }} className="absolute -inset-y-[8%] inset-x-0">
          <Image src="/images/hero-stage.jpg" alt="" fill priority sizes="(min-width: 1024px) 620px, 100vw" className="object-cover" />
        </motion.div>
        <div className="absolute inset-0 bg-gradient-to-t from-[#0B0D12]/70 via-transparent to-[#0B0D12]/20" />

        {/* Layer 2: frosted site window */}
        <motion.div style={{ y: windowY }} className="frost-light absolute left-[5%] top-[8%] w-[62%] rounded-[14px] shadow-2xl shadow-black/30">
          <div className="flex items-center gap-1.5 border-b border-[#E4E6EB] px-3.5 py-2.5">
            <span className="h-2 w-2 rounded-full bg-[#E4E6EB]" />
            <span className="h-2 w-2 rounded-full bg-[#E4E6EB]" />
            <span className="h-2 w-2 rounded-full bg-[#E4E6EB]" />
            <span className="ml-3 font-mono text-[10px] text-[#525866]">yoursite.com</span>
          </div>
          <div className="space-y-3 p-4 sm:p-5">
            <p ref={(el) => { targets.current.heading = el; }} className="tracking-display text-[15px] font-semibold text-[#0B0D12] sm:text-base">
              Request a deployment
            </p>
            <MockField label="Full name" refFn={(el) => { targets.current.name = el; }} className={focus('name')}>
              {reached(0) && <TypedValue key={`n-${cycle}`} text="Alex Rivera" />}
            </MockField>
            <div>
              <p className="mb-1 text-[10px] text-[#525866]">Plan</p>
              <div className="grid grid-cols-3 gap-1.5">
                {['Open Source', 'Pro', 'Enterprise'].map((plan) => {
                  const selected = plan === 'Pro' && reached(1);
                  return (
                    <div
                      key={plan}
                      ref={plan === 'Pro' ? (el) => { targets.current.plan = el; } : undefined}
                      className={`truncate rounded-[7px] border px-1.5 py-1 text-center text-[10px] transition-all duration-300 ${
                        selected ? 'border-[#1D4ED8] bg-[#1D4ED8] text-white' : plan === 'Pro' ? `${focus('plan')} bg-white text-[#0B0D12]` : 'border-[#E4E6EB] bg-white text-[#525866]'
                      }`}
                    >
                      {plan}
                    </div>
                  );
                })}
              </div>
            </div>
            <MockField label="Launch date" refFn={(el) => { targets.current.date = el; }} className={focus('date')}>
              {reached(2) ? <span className="font-mono text-[#0B0D12]">2026-07-01</span> : <span className="text-[#9aa0ab]">yyyy-mm-dd</span>}
            </MockField>
            <div
              ref={(el) => { targets.current.submit = el; }}
              className={`flex h-7 items-center justify-center gap-1.5 rounded-[7px] text-[11px] font-medium text-white transition-all duration-300 ${
                reached(4) ? 'bg-[#1D4ED8]' : 'bg-[#0B0D12]'
              } ${active === 'submit' ? 'scale-[0.97]' : ''}`}
            >
              {reached(4) ? (
                <>
                  <Check className="h-3 w-3" /> Request sent
                </>
              ) : (
                'Submit request'
              )}
            </div>
          </div>
        </motion.div>

        {/* Layer 3: frosted assistant panel */}
        <motion.div
          style={{ y: chatY }}
          ref={(el: HTMLDivElement | null) => { targets.current.chat = el; }}
          className="frost absolute bottom-[6%] right-[4%] w-[38%] rounded-[14px] p-3 text-white shadow-2xl shadow-black/40"
        >
          <div className="flex items-center justify-between border-b border-white/15 pb-2">
            <span className="text-[11px] font-medium">Little Bob</span>
            <span className="h-1.5 w-1.5 rounded-full bg-[#4ade80]" />
          </div>
          <p className="mt-2.5 rounded-[9px] bg-white/90 px-2.5 py-1.5 text-[10.5px] leading-snug text-[#0B0D12]">
            Fill the form for Alex Rivera, Pro plan, launch 1 July
          </p>
          <div className="mt-2 min-h-[44px]">
            <AnimatePresence mode="wait">
              {step >= 0 && (
                <motion.p
                  key={step}
                  initial={{ opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -5 }}
                  transition={{ duration: 0.25 }}
                  className="text-[10.5px] leading-snug text-white/85"
                >
                  {STEPS[step].message}
                </motion.p>
              )}
            </AnimatePresence>
          </div>
          <div className="mt-2 flex gap-1">
            {STEPS.map((s, i) => (
              <span key={s.target} className={`h-[3px] flex-1 rounded-full transition-colors duration-300 ${i <= step ? 'bg-white' : 'bg-white/20'}`} />
            ))}
          </div>
        </motion.div>

        {/* Screenshot capture */}
        <AnimatePresence>
          {active === 'heading' && (
            <motion.div
              key="flash"
              className="pointer-events-none absolute inset-0 bg-white"
              initial={{ opacity: 0 }}
              animate={{ opacity: [0, 0.7, 0] }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.6, times: [0, 0.15, 1] }}
            />
          )}
        </AnimatePresence>
        <AnimatePresence>
          {active === 'heading' && (
            <motion.div key="frame" initial={{ opacity: 0, scale: 1.03 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} className="pointer-events-none absolute inset-4">
              {['left-0 top-0 border-l border-t', 'right-0 top-0 border-r border-t', 'left-0 bottom-0 border-l border-b', 'right-0 bottom-0 border-r border-b'].map((c) => (
                <span key={c} className={`absolute h-6 w-6 border-white ${c}`} />
              ))}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Animated pointer */}
        <motion.div
          className="pointer-events-none absolute left-0 top-0 z-20"
          animate={{ left: `${cursor.x}%`, top: `${cursor.y}%` }}
          transition={{ type: 'spring', stiffness: 65, damping: 16, mass: 0.9 }}
        >
          <motion.span
            key={`ripple-${step}`}
            className="absolute -left-3.5 -top-3.5 h-7 w-7 rounded-full border border-[#1D4ED8]"
            initial={{ opacity: 0.9, scale: 0.2 }}
            animate={{ opacity: 0, scale: 1.7 }}
            transition={{ duration: 0.8, delay: 0.6 }}
          />
          <svg width="22" height="22" viewBox="0 0 24 24" className="drop-shadow-[0_4px_8px_rgba(0,0,0,0.35)]">
            <path d="M3 2l17 8.5-7.2 1.9 4 7.4-3 1.6-4-7.4L4.4 19z" fill="#1D4ED8" stroke="white" strokeWidth="1.5" strokeLinejoin="round" />
          </svg>
        </motion.div>
      </motion.div>
    </div>
  );
}

function MockField({
  label,
  children,
  refFn,
  className,
}: {
  label: string;
  children: ReactNode;
  refFn: (el: HTMLDivElement | null) => void;
  className: string;
}) {
  return (
    <div>
      <p className="mb-1 text-[10px] text-[#525866]">{label}</p>
      <div ref={refFn} className={`h-7 rounded-[7px] border bg-white px-2.5 text-[11px] leading-7 transition-all duration-300 ${className}`}>
        {children}
      </div>
    </div>
  );
}

function TypedValue({ text }: { text: string }) {
  return (
    <motion.span
      className="inline-block overflow-hidden whitespace-nowrap align-top text-[#0B0D12]"
      initial={{ width: 0 }}
      animate={{ width: 'auto' }}
      transition={{ duration: 0.7, ease: 'linear', delay: 0.45 }}
    >
      {text}
    </motion.span>
  );
}
