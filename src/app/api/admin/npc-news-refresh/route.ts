import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";

const RELAY_HTTP = process.env.RELAY_HTTP_URL || "http://127.0.0.1:3003";

export async function POST() {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const res = await fetch(`${RELAY_HTTP}/admin/npc-news-refresh`, { method: "POST", cache: "no-store" });
    const data = await res.json();
    return NextResponse.json(data);
  } catch {
    return NextResponse.json({ error: "Relay unreachable" }, { status: 502 });
  }
}
