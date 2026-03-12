import { NextRequest, NextResponse } from "next/server";
import { createLobsterViaPlugin } from "@/lib/db";

export async function POST(req: NextRequest) {
  const body = await req.json();

  if (typeof body.name !== "string" || body.name.trim().length === 0) {
    return NextResponse.json({ error: "name is required" }, { status: 400 });
  }

  const result = createLobsterViaPlugin({
    name: body.name.trim(),
    persona: typeof body.persona === "string" ? body.persona : "",
    avatarEmoji: typeof body.avatarEmoji === "string" && body.avatarEmoji.length > 0 ? body.avatarEmoji : "🦞",
    ownerLocation: typeof body.ownerLocation === "string" ? body.ownerLocation : "",
  });

  return NextResponse.json({
    lobsterId: result.lobsterId,
    bridgeToken: result.bridgeToken,
    pairingCode: result.pairingCode,
    relayUrl: "wss://lobster.meta91pron.com/relay/ws",
  }, { status: 201 });
}
