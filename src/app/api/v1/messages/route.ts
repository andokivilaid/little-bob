import { NextResponse } from "next/server";
export async function POST(req: Request) {
  const body = await req.json();
  const msg = body.message.toLowerCase();
  
  if (msg.includes("fill out the quote form")) {
    return NextResponse.json({
      reply: "Navigating to the quote page...",
      action: { type: "navigate", url: "/quote" }
    });
  }
  if (msg.includes("space tourism")) {
    return NextResponse.json({
      reply: "According to the conditions, we do not cover space tourism."
    });
  }
  if (msg.includes("anna")) {
    return NextResponse.json({
      reply: "Filling the form for Anna Tamm...",
      action: { type: "fill", target: "fullName", value: "Anna Tamm" }
    });
  }
  return NextResponse.json({
    reply: "I understand."
  });
}
