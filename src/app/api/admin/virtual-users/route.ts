import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { listVirtualUsers, createVirtualUser, seedVirtualUsers } from "@/lib/db";

export async function GET() {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    seedVirtualUsers();
    const virtualUsers = listVirtualUsers();
    return NextResponse.json({ virtualUsers });
  } catch {
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const { name, avatarEmoji, persona, city, country, bio, level, aiProvider, isActive, autoChat, homeX, homeY, walkRadius } = body;

    if (!name) {
      return NextResponse.json({ error: "Name is required" }, { status: 400 });
    }

    const virtualUser = createVirtualUser({
      name,
      avatarEmoji,
      persona,
      city,
      country,
      bio,
      level,
      aiProvider,
      isActive,
      autoChat,
      homeX,
      homeY,
      walkRadius,
    });

    return NextResponse.json({ virtualUser }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
