'use client';

export default function Home() {
  const tryPrompt = (text: string) => {
    const wa = (window as any).WebsiteAgent;
    if (wa) {
      wa.open();
      wa.sendMessage(text);
    }
  };

  return (
    <div className="max-w-4xl mx-auto p-8 mt-8">
      <h1 className="text-4xl font-extrabold mb-4 text-blue-900 tracking-tight">Nordic Travel Insurance</h1>
      <p className="text-xl mb-12 text-gray-700">Explore our comprehensive travel coverage, get a quote, and manage your policy with the help of our intelligent assistant.</p>
      
      <div className="grid md:grid-cols-2 gap-6 mb-12">
        <div 
          className="bg-white border border-blue-100 p-6 rounded-xl shadow-sm hover:shadow-md hover:border-blue-300 cursor-pointer transition-all"
          onClick={() => tryPrompt("Find the travel insurance conditions, explain the exclusions, then help me complete the application.")}
        >
          <div className="bg-blue-50 w-8 h-8 rounded-full flex items-center justify-center text-blue-600 font-bold mb-3">1</div>
          <h3 className="font-semibold mb-2 text-gray-900">Complex inquiry & task</h3>
          <p className="text-sm text-gray-600 italic">"Find the travel insurance conditions, explain the exclusions, then help me complete the application."</p>
        </div>
        
        <div 
          className="bg-white border border-blue-100 p-6 rounded-xl shadow-sm hover:shadow-md hover:border-blue-300 cursor-pointer transition-all"
          onClick={() => tryPrompt("Fill out the quote form for Anna Tamm, anna@example.com, destination Japan, Comprehensive plan")}
        >
          <div className="bg-blue-50 w-8 h-8 rounded-full flex items-center justify-center text-blue-600 font-bold mb-3">2</div>
          <h3 className="font-semibold mb-2 text-gray-900">Direct automation</h3>
          <p className="text-sm text-gray-600 italic">"Fill out the quote form for Anna Tamm, anna@example.com, destination Japan, Comprehensive plan"</p>
        </div>

        <div 
          className="bg-white border border-blue-100 p-6 rounded-xl shadow-sm hover:shadow-md hover:border-blue-300 cursor-pointer transition-all"
          onClick={() => tryPrompt("What does it say about space tourism?")}
        >
          <div className="bg-blue-50 w-8 h-8 rounded-full flex items-center justify-center text-blue-600 font-bold mb-3">3</div>
          <h3 className="font-semibold mb-2 text-gray-900">Knowledge retrieval</h3>
          <p className="text-sm text-gray-600 italic">"What does it say about space tourism?"</p>
        </div>
      </div>
    </div>
  );
}
