import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 32) {
    return NextResponse.json({ error: "Announcement publishing job is not configured." }, { status: 503 });
  }
  const provided = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  if (provided.length !== expected.length || !timingSafeEqual(provided, expected)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  try {
    const admin = createAdminClient();
    const { data, error } = await admin.rpc("publish_due_announcements", { batch_limit: 20 });
    if (error) {
      return NextResponse.json({ error: "Scheduled announcement publishing failed.", detail: error.message }, { status: 500 });
    }
    return NextResponse.json({ ok: true, notifications_delivered: data ?? 0 }, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    return NextResponse.json({
      error: "Scheduled announcement publishing failed.",
      detail: error instanceof Error ? error.message : "Unknown error",
    }, { status: 500 });
  }
}
