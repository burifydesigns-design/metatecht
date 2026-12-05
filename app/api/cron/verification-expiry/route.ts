import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 32) {
    return NextResponse.json({ error: "Verification-expiry job is not configured." }, { status: 503 });
  }
  const provided = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  if (provided.length !== expected.length || !timingSafeEqual(provided, expected)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  try {
    const admin = createAdminClient();
    const { data, error } = await admin.rpc("queue_verification_expiry_notifications", { days_ahead: 30 });
    if (error) {
      return NextResponse.json({ error: "Expiry notification job failed.", detail: error.message }, { status: 500 });
    }
    return NextResponse.json({ ok: true, notifications_created: data ?? 0 }, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    return NextResponse.json({
      error: "Expiry notification job failed.",
      detail: error instanceof Error ? error.message : "Unknown error",
    }, { status: 500 });
  }
}
