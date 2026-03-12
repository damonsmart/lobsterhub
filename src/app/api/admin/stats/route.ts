import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { getAdminStats, getEnhancedAdminStats } from "@/lib/db";

const RELAY_HTTP = process.env.RELAY_HTTP_URL || "http://127.0.0.1:3003";

export async function GET() {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const baseStats = getAdminStats();
    const enhanced = getEnhancedAdminStats();

    let relayStats = null;
    try {
      const res = await fetch(`${RELAY_HTTP}/admin/relay-stats`, { cache: "no-store" });
      if (res.ok) relayStats = await res.json();
    } catch { /* relay may be down */ }

    return NextResponse.json({ ...baseStats, ...enhanced, relay: relayStats });
  } catch {
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
