'use client';

import Link from 'next/link';
import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Menu, X } from 'lucide-react';
import { openWidget } from './agent';
import { Logo } from './Logo';
import { useIsAdmin } from './useIsAdmin';

const PUBLIC_LINKS = [
  { href: '/#how-it-works', label: 'How it works' },
  { href: '/#sandbox', label: 'Live form' },
  { href: '/#faq', label: 'FAQ' },
];
const ADMIN_LINK = { href: '/console', label: 'Admin Console' };

export function Navbar() {
  const [open, setOpen] = useState(false);
  const isAdmin = useIsAdmin();
  const NAV_LINKS = isAdmin ? [...PUBLIC_LINKS, ADMIN_LINK] : PUBLIC_LINKS;

  return (
    <header className="sticky top-0 z-50 border-b border-[#E4E6EB] bg-[#FAF9F7]/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-6 px-5 sm:px-8">
        <Link href="/" className="flex items-center gap-2.5" onClick={() => setOpen(false)}>
          <Logo />
          <span className="text-[15px] font-semibold tracking-[-0.02em]">Website Agent</span>
        </Link>

        <nav aria-label="Main" className="hidden items-center gap-8 md:flex">
          {NAV_LINKS.map((link) => (
            <Link key={link.href} href={link.href} className="text-sm text-[#525866] transition-colors hover:text-[#0B0D12]">
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => openWidget()}
            className="hidden h-9 items-center rounded-[10px] bg-[#0B0D12] px-4 text-sm font-medium text-white transition hover:bg-[#1D4ED8] sm:inline-flex"
          >
            Open assistant
          </button>
          <button
            type="button"
            className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] border border-[#E4E6EB] bg-white md:hidden"
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
          >
            {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {open && (
          <motion.nav
            aria-label="Mobile"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden border-t border-[#E4E6EB] md:hidden"
          >
            <div className="flex flex-col px-5 py-2">
              {NAV_LINKS.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setOpen(false)}
                  className="border-b border-[#E4E6EB] py-3 text-sm text-[#0B0D12] last:border-0"
                >
                  {link.label}
                </Link>
              ))}
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  openWidget();
                }}
                className="my-3 h-10 rounded-[10px] bg-[#0B0D12] text-sm font-medium text-white"
              >
                Open assistant
              </button>
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}
