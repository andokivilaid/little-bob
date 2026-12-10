"use client";
import { useState } from "react";
export default function Quote() {
  const [submitted, setSubmitted] = useState(false);
  if (submitted) return <div className="p-8">Verified confirmation: Submitted!</div>;
  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold">Travel Insurance Application Form</h1>
      <form onSubmit={(e) => { e.preventDefault(); setSubmitted(true); }} className="flex flex-col gap-4 mt-4 max-w-md">
        <input name="fullName" placeholder="Full Name" className="border p-2" required />
        <input name="email" type="email" placeholder="Email" className="border p-2" required />
        <input name="phone" placeholder="Phone" className="border p-2" />
        <select name="destination" className="border p-2">
          <option value="">Select Destination...</option>
          <option value="Japan">Japan</option>
          <option value="Europe">Europe</option>
        </select>
        <input name="startDate" type="date" className="border p-2" required />
        <input name="endDate" type="date" className="border p-2" required />
        <div className="flex gap-4">
          <label><input type="radio" name="tier" value="Basic" /> Basic</label>
          <label><input type="radio" name="tier" value="Standard" /> Standard</label>
          <label><input type="radio" name="tier" value="Comprehensive" /> Comprehensive</label>
        </div>
        <div>
          <label className="block"><input type="checkbox" name="addon_winter" /> Winter Sports</label>
          <label className="block"><input type="checkbox" name="addon_rental" /> Rental Car Excess</label>
          <label className="block"><input type="checkbox" name="addon_cancel" /> Trip Cancellation</label>
        </div>
        <input name="personalId" placeholder="Personal ID Code" className="border p-2" data-agent-redact="value" />
        <input name="agentNotes" placeholder="Internal Agent Notes" className="border p-2" data-agent-ignore />
        <button type="submit" className="bg-blue-500 text-white p-2 mt-4">Submit</button>
      </form>
    </div>
  );
}
