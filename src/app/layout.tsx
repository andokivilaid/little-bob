import type { Metadata } from 'next';
import { JetBrains_Mono, Plus_Jakarta_Sans } from 'next/font/google';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import './globals.css';

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-jakarta',
  display: 'swap',
});

const jetbrains = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-jetbrains',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Little Bob — One-Line Embeddable AI Site Assistant',
  description:
    'Add one script tag and Little Bob gives your website an assistant that knows every page, answers with links to your content, fills forms with a visible cursor, sees the page, and talks by voice.',
  icons: { icon: '/icon.svg' },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${jakarta.variable} ${jetbrains.variable}`}>
      <body className="min-h-screen bg-[#FAF9F7] font-sans text-[#0B0D12] antialiased">
        <Navbar />
        <main className="relative">{children}</main>
        <Footer />
        <script defer src="/sdk/v1/widget.js" data-project-id="little_bob_site"></script>
      </body>
    </html>
  );
}
