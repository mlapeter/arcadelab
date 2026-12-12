import { NextRequest, NextResponse } from "next/server";
import { moderatePending } from "@/lib/moderation";

// Daily sweep for games that never got a moderation verdict (the publish-time
// pass failed: API outage, unparseable reply, function cut short). Without
// it, a failure leaves a game live and unchecked forever — 148 did in
// Sep–Oct 2026. Triggered by Vercel cron (vercel.json) with CRON_SECRET.

export const maxDuration = 60; // ~8 model calls; the daily cron chips at any backlog

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return NextResponse.json({ error: "CRON_SECRET not configured" }, { status: 503 });
  }
  if (request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const results = await moderatePending({ limit: 8 });
  const failed = results.filter((r) => r.action === "failed").length;
  if (failed) console.error(`[moderation-retry] ${failed} of ${results.length} still failing`);
  return NextResponse.json({ checked: results.length, failed, results });
}
