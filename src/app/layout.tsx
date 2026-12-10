import './globals.css';

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-gray-50 text-gray-900 font-sans">
        <header className="bg-white shadow-sm sticky top-0 z-50">
          <div className="max-w-5xl mx-auto px-4 py-4 flex items-center justify-between">
            <a href="/" className="text-xl font-bold text-blue-900 tracking-tight">Nordic Travel</a>
            <nav className="flex gap-6 font-medium text-sm text-gray-600">
              <a href="/" className="hover:text-blue-600 transition-colors">Home</a>
              <a href="/conditions" className="hover:text-blue-600 transition-colors">Conditions</a>
              <a href="/quote" className="hover:text-blue-600 transition-colors">Get a Quote</a>
              <a href="/faq" className="hover:text-blue-600 transition-colors">FAQ</a>
              <a href="/console" className="hover:text-blue-600 transition-colors border-l pl-6 border-gray-300">Console</a>
            </nav>
          </div>
        </header>
        <main className="pb-16">
          {children}
        </main>
        <script defer src="/sdk/v1/widget.js" data-project-id="site_demo_nordic_travel"></script>
      </body>
    </html>
  );
}
