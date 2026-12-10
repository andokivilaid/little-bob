'use client';
import { useState } from 'react';

export default function Quote() {
  const [submitted, setSubmitted] = useState(false);

  if (submitted) return (
    <div className="max-w-xl mx-auto p-8">
      <div className="bg-green-50 border border-green-200 text-green-800 p-6 rounded-lg text-center">
        <h2 className="text-2xl font-bold mb-2">Verified confirmation: Submitted!</h2>
        <p>Reference: #{Math.floor(Math.random()*1000000)}</p>
      </div>
      <a href="/" className="block mt-8 text-center text-blue-600 hover:underline">&larr; Back home</a>
    </div>
  );

  return (
    <div className="max-w-xl mx-auto p-8">
      <h1 className="text-3xl font-bold mb-6">Travel Insurance Application Form</h1>
      
      <form onSubmit={(e) => { e.preventDefault(); setSubmitted(true); }} className="space-y-4">
        
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Full Name</label>
          <input name="fullName" placeholder="Full Name" className="w-full border border-gray-300 rounded p-2 focus:ring-2 focus:ring-blue-500" required />
        </div>
        
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
          <input name="email" type="email" placeholder="Email" className="w-full border border-gray-300 rounded p-2 focus:ring-2 focus:ring-blue-500" required />
        </div>
        
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Phone</label>
          <input name="phone" type="tel" placeholder="Phone" className="w-full border border-gray-300 rounded p-2 focus:ring-2 focus:ring-blue-500" />
        </div>
        
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Destination</label>
          <select name="destination" className="w-full border border-gray-300 rounded p-2 focus:ring-2 focus:ring-blue-500">
            <option value="">Select Destination...</option>
            <option value="Schengen Europe">Schengen Europe</option>
            <option value="Japan">Japan</option>
            <option value="United States">United States</option>
            <option value="Thailand">Thailand</option>
            <option value="Australia">Australia</option>
            <option value="Worldwide">Worldwide</option>
          </select>
        </div>
        
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Start Date</label>
            <input name="startDate" type="date" className="w-full border border-gray-300 rounded p-2 focus:ring-2 focus:ring-blue-500" required />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">End Date</label>
            <input name="endDate" type="date" className="w-full border border-gray-300 rounded p-2 focus:ring-2 focus:ring-blue-500" required />
          </div>
        </div>
        
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">Coverage Tier</label>
          <div className="flex gap-4">
            <label className="flex items-center"><input type="radio" name="tier" value="Basic" className="mr-2" /> Basic</label>
            <label className="flex items-center"><input type="radio" name="tier" value="Standard" className="mr-2" /> Standard</label>
            <label className="flex items-center"><input type="radio" name="tier" value="Comprehensive" className="mr-2" /> Comprehensive</label>
          </div>
        </div>
        
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">Add-ons</label>
          <div className="space-y-2">
            <label className="flex items-center"><input type="checkbox" name="addon_winter" className="mr-2" /> Winter Sports</label>
            <label className="flex items-center"><input type="checkbox" name="addon_rental" className="mr-2" /> Rental Car Excess</label>
            <label className="flex items-center"><input type="checkbox" name="addon_cancel" className="mr-2" /> Trip Cancellation</label>
          </div>
        </div>
        
        <div className="bg-gray-50 p-4 border rounded relative">
          <span className="absolute top-2 right-2 text-xs bg-red-100 text-red-700 px-2 py-1 rounded">Redacted from AI context</span>
          <label className="block text-sm font-medium text-gray-700 mb-1">Personal ID / National Code</label>
          <input name="personalId" placeholder="Personal ID Code" className="w-full border border-gray-300 rounded p-2 focus:ring-2 focus:ring-blue-500" data-agent-redact="value" />
        </div>
        
        <section data-agent-ignore className="bg-gray-100 border-l-4 border-gray-400 p-4 relative">
          <span className="absolute top-2 right-2 text-xs bg-gray-200 text-gray-700 px-2 py-1 rounded">Excluded from AI</span>
          <label className="block text-sm font-medium text-gray-700 mb-1">Internal Agent Notes</label>
          <input name="agentNotes" placeholder="Underwriter notes..." className="w-full border border-gray-300 rounded p-2 focus:ring-2 focus:ring-blue-500" />
        </section>
        
        <button type="submit" id="submit-btn" className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 px-4 rounded mt-6 transition-colors">Submit</button>
      </form>
      
      <div className="mt-8 pt-8 border-t">
        <button 
          onClick={() => {
            const wa = (window as any).WebsiteAgent;
            if (wa) {
              wa.setIdentityEpoch(Date.now());
            }
          }}
          className="text-sm text-gray-500 hover:text-gray-800"
        >
          Simulate Login / Switch User (Reset Private Session)
        </button>
      </div>
    </div>
  );
}
