import Link from 'next/link';
import { Logo } from './Logo';

const LINKS = [
  { href: '/#how-it-works', label: 'How it works' },
  { href: '/#sandbox', label: 'Live form' },
  { href: '/#faq', label: 'FAQ' },
  { href: '/console', label: 'Admin Console' },
];

export function Footer() {
  return (
    <footer className="border-t border-[#E4E6EB]">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-10 px-5 py-14 sm:px-8 md:flex-row md:items-start md:justify-between">
        <div className="max-w-sm">
          <div className="flex items-center gap-2.5">
            <Logo />
            <span className="font-semibold tracking-[-0.02em]">Website Agent</span>
          </div>
          <p className="mt-4 text-sm leading-relaxed text-[#525866]">
            One script tag. Your site answers questions, guides visitors and completes tasks for them.
          </p>
        </div>
        <nav aria-label="Footer" className="grid grid-cols-2 gap-x-12 gap-y-3 text-sm sm:grid-cols-3">
          {LINKS.map((link) => (
            <Link key={link.href} href={link.href} className="text-[#525866] transition hover:text-[#0B0D12]">
              {link.label}
            </Link>
          ))}
          <a href="/embed-demo.html" className="text-[#525866] transition hover:text-[#0B0D12]">
            Static HTML demo
          </a>
        </nav>
      </div>
      <div className="border-t border-[#E4E6EB]">
        <div className="mx-auto flex max-w-[1200px] flex-col gap-2 px-5 py-6 text-xs text-[#525866] sm:flex-row sm:justify-between sm:px-8">
          <span>Licensed under GNU AGPL-3.0</span>
          <span className="font-mono">/sdk/v1/widget.js</span>
        </div>
      </div>
    </footer>
  );
}
