"use client";
import { useState } from "react";
export default function Console() {
  const [status, setStatus] = useState("idle");
  const crawl = async () => {
    setStatus("crawling");
    await new Promise(r => setTimeout(r, 2000));
    setStatus("ready");
  };
  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold">Owner Console</h1>
      <p>Snippet:</p>
      <pre className="bg-gray-100 p-2 text-sm">{`<script defer src="/sdk/v1/widget.js" data-project-id="site_demo_nordic_travel"></script>`}</pre>
      <button onClick={crawl} className="bg-blue-500 text-white p-2 mt-4">Index public website</button>
      <p className="mt-2">Status: {status}</p>
    </div>
  );
}
