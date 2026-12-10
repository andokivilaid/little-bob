import { NextResponse } from "next/server";
export async function POST() {
  return NextResponse.json({ sessionId: "sess_" + Date.now() });
}
