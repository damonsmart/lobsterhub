import { NextResponse, NextRequest } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";

const RELAY_HTTP = process.env.RELAY_HTTP_URL || "http://127.0.0.1:3003";

export async function GET(req: NextRequest) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const { searchParams } = req.nextUrl;
    const qs = new URLSearchParams();
    if (searchParams.get("page")) qs.set("page", searchParams.get("page")!);
    if (searchParams.get("limit")) qs.set("limit", searchParams.get("limit")!);
    if (searchParams.get("search")) qs.set("search", searchParams.get("search")!);

    const res = await fetch(`${RELAY_HTTP}/admin/chat-messages?${qs.toString()}`, { cache: "no-store" });
    const data = await res.json();
    return NextResponse.json(data);
  } catch {
    return NextResponse.json({ error: "Relay unreachable" }, { status: 502 });
  }
}

export async function DELETE(req: NextRequest) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const { searchParams } = req.nextUrl;
    const id = searchParams.get("id");
    if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });

    const res = await fetch(`${RELAY_HTTP}/admin/chat-messages/${id}`, { method: "DELETE" });
    const data = await res.json();
    return NextResponse.json(data);
  } catch {
    return NextResponse.json({ error: "Relay unreachable" }, { status: 502 });
  }
}
