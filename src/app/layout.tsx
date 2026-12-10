export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        <script defer src="/sdk/v1/widget.js" data-project-id="site_demo_nordic_travel"></script>
      </body>
    </html>
  );
}
