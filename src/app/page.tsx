export default function Home() {
  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold">Nordic Travel Insurance</h1>
      <p>Try these demo prompts:</p>
      <ul>
        <li>Find the travel insurance conditions, explain the exclusions...</li>
        <li>Fill out the quote form for Anna Tamm...</li>
      </ul>
      <nav className="mt-4 flex gap-4">
        <a href="/conditions" className="text-blue-500">Conditions</a>
        <a href="/quote" className="text-blue-500">Quote</a>
        <a href="/faq" className="text-blue-500">FAQ</a>
        <a href="/console" className="text-blue-500">Console</a>
      </nav>
    </div>
  );
}
