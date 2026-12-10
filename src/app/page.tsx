'use client';

export default function Home() {
  const tryPrompt = (text: string) => {
    const wa = (window as any).WebsiteAgent;
    if (wa) {
      wa.open();
      const input = wa.ui.shadowRoot.getElementById('chat-input');
      const btn = wa.ui.shadowRoot.getElementById('send-btn');
      if (input && btn) {
        input.value = text;
        btn.click();
      }
    }
  };

  return (
    <div className="max-w-4xl mx-auto p-8">
      <h1 className="text-4xl font-bold mb-4 text-blue-900">Nordic Travel Insurance</h1>
      <p className="text-lg mb-8 text-gray-700">Explore our comprehensive travel coverage.</p>
      
      <div className="grid md:grid-cols-2 gap-6 mb-12">
        <div 
          className="border p-6 rounded-lg shadow-sm hover:shadow-md cursor-pointer transition-shadow"
          onClick={() => tryPrompt("Find the travel insurance conditions, explain the exclusions, then help me complete the application.")}
        >
          <h3 className="font-semibold mb-2">Prompt 1</h3>
          <p className="text-sm text-gray-600">"Find the travel insurance conditions, explain the exclusions, then help me complete the application."</p>
        </div>
        
        <div 
          className="border p-6 rounded-lg shadow-sm hover:shadow-md cursor-pointer transition-shadow"
          onClick={() => tryPrompt("Fill out the quote form for Anna Tamm, anna@example.com, destination Japan, Comprehensive plan")}
        >
          <h3 className="font-semibold mb-2">Prompt 2</h3>
          <p className="text-sm text-gray-600">"Fill out the quote form for Anna Tamm, anna@example.com, destination Japan, Comprehensive plan"</p>
        </div>

        <div 
          className="border p-6 rounded-lg shadow-sm hover:shadow-md cursor-pointer transition-shadow"
          onClick={() => tryPrompt("What does it say about space tourism?")}
        >
          <h3 className="font-semibold mb-2">Prompt 3</h3>
          <p className="text-sm text-gray-600">"What does it say about space tourism?"</p>
        </div>
      </div>
      
      <nav className="flex gap-4 border-t pt-6">
        <a href="/conditions" className="text-blue-600 hover:underline">Conditions</a>
        <a href="/quote" className="text-blue-600 hover:underline">Get a Quote</a>
        <a href="/faq" className="text-blue-600 hover:underline">FAQ</a>
        <a href="/console" className="text-blue-600 hover:underline">Owner Console</a>
      </nav>
    </div>
  );
}
