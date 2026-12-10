import { NextResponse } from "next/server";
export async function POST() {
  return NextResponse.json({ jobId: "job_" + Date.now(), status: "queued" });
}
