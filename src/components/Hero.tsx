'use client';

import Link from 'next/link';
import { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowDown } from 'lucide-react';
import { CinemaFrame } from './CinemaFrame';
import { CopySnippet } from './CopySnippet';
import { openWidget } from './agent';

const SNIPPET = '<script defer src="/sdk/v1/widget.js" data-project-id="little_bob_site"></script>';

const rise = {
  hidden: { opacity: 0, y: 16 },
  show: (i: number) => ({ opacity: 1, y: 0, transition: { delay: 0.07 * i, duration: 0.7, ease: [0.22, 1, 0.36, 1] as const } }),
};

export function Hero() {
  const [hint, setHint] = useState<string | null>(null);

  const tryAssistant = () => {
    if (!openWidget()) {
      setHint('The assistant is still loading. Try again in a moment.');
      setTimeout(() => setHint(null), 2500);
    }
  };

  return (
    <section className="mx-auto grid max-w-[1200px] items-center gap-14 px-5 pb-24 pt-14 sm:px-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-16 lg:pb-32 lg:pt-24">
      <div className="min-w-0">
        <motion.p variants={rise} initial="hidden" animate="show" custom={0} className="font-mono text-xs text-[#525866]">
          Little Bob — embeddable site assistant
        </motion.p>

        <motion.h1
          variants={rise}
          initial="hidden"
          animate="show"
          custom={1}
          className="tracking-display mt-6 text-[2.6rem] font-semibold leading-[1.02] sm:text-[3.4rem] lg:text-[3.7rem]"
        >
          One script tag. Your site now answers, navigates, and <span className="text-[#1D4ED8]">acts.</span>
        </motion.h1>

        <motion.p variants={rise} initial="hidden" animate="show" custom={2} className="mt-7 max-w-[34rem] text-[17px] leading-relaxed text-[#525866]">
          Add one line to any website. Visitors get an assistant that knows every page, answers with links to your own
          content, fills forms while they watch, looks at the screen and takes voice questions. You set it up by chatting with it.
        </motion.p>

        <motion.div variants={rise} initial="hidden" animate="show" custom={3} className="mt-9 max-w-[34rem]">
          <CopySnippet snippet={SNIPPET} />
        </motion.div>

        <motion.div variants={rise} initial="hidden" animate="show" custom={4} className="mt-5 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={tryAssistant}
            className="inline-flex h-11 items-center rounded-[10px] bg-[#0B0D12] px-5 text-sm font-medium text-white transition hover:bg-[#1D4ED8]"
          >
            Try Little Bob
          </button>
          <Link
            href="/#sandbox"
            className="inline-flex h-11 items-center gap-2 rounded-[10px] border border-[#E4E6EB] bg-white px-5 text-sm font-medium text-[#0B0D12] transition hover:border-[#0B0D12]"
          >
            Test live form
            <ArrowDown className="h-4 w-4" aria-hidden />
          </Link>
          {hint && <span className="text-xs text-[#525866]">{hint}</span>}
        </motion.div>
      </div>

      <motion.div
        className="min-w-0"
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.9, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}
      >
        <CinemaFrame />
      </motion.div>
    </section>
  );
}
