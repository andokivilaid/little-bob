export default function Conditions() {
  return (
    <div className="max-w-4xl mx-auto p-8 prose">
      <h1>Travel Insurance Policy Conditions</h1>
      <p className="lead">Edition 2026.2. Effective 1 January 2026.</p>
      
      <h2>Coverage limits</h2>
      <p>We cover up to 50,000 EUR for medical expenses.</p>
      
      <h2 id="exclusions">Exclusions</h2>
      <p>We do not cover:</p>
      <ul>
        <li>Space tourism</li>
        <li>Unattended baggage</li>
        <li>Undeclared pre-existing conditions</li>
        <li>Professional or extreme sports (unless add-on purchased)</li>
        <li>Travel to sanctioned zones</li>
      </ul>
      
      <h2>Claims</h2>
      <p>Process is fast.</p>
      
      <a href="/" className="text-blue-600 no-underline hover:underline">&larr; Back home</a>
    </div>
  );
}
