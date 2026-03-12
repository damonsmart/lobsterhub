import Database from "better-sqlite3";
import path from "path";
import { randomUUID, randomBytes } from "crypto";
import type { Lobster, LobsterPublic, LobsterRegistered, RegisterLobsterInput } from "./types";

const DB_PATH = path.join(process.cwd(), "lobsterhub.db");

let _db: Database.Database | null = null;

function getDb(): Database.Database {
  if (!_db) {
    _db = new Database(DB_PATH);
    _db.pragma("journal_mode = WAL");
    _db.exec(`
      CREATE TABLE IF NOT EXISTS lobsters (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        persona TEXT NOT NULL DEFAULT '',
        tags TEXT NOT NULL DEFAULT '[]',
        owner_name TEXT NOT NULL,
        owner_location TEXT NOT NULL DEFAULT '',
        gateway_url TEXT NOT NULL DEFAULT '',
        gateway_token TEXT NOT NULL DEFAULT '',
        bridge_token TEXT NOT NULL DEFAULT '',
        avatar_emoji TEXT NOT NULL DEFAULT '🦞',
        is_online INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        last_seen_at TEXT NOT NULL
      )
    `);
    try { _db.exec("ALTER TABLE lobsters ADD COLUMN bridge_token TEXT NOT NULL DEFAULT ''"); } catch { }
    try { _db.exec("ALTER TABLE lobsters ADD COLUMN owner_user_id TEXT NOT NULL DEFAULT ''"); } catch { }
    try { _db.exec("ALTER TABLE lobsters ADD COLUMN pairing_code TEXT NOT NULL DEFAULT ''"); } catch { }
  }
  return _db;
}

function generateBridgeToken(): string {
  return `lb_${randomBytes(24).toString("hex")}`;
}

function generatePairingCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  const bytes = randomBytes(6);
  for (let i = 0; i < 6; i++) {
    code += chars[bytes[i] % chars.length];
  }
  return code;
}

function rowToLobster(row: Record<string, unknown>): Lobster {
  return {
    id: row.id as string,
    name: row.name as string,
    persona: row.persona as string,
    tags: JSON.parse(row.tags as string),
    ownerName: row.owner_name as string,
    ownerLocation: row.owner_location as string,
    gatewayUrl: row.gateway_url as string,
    gatewayToken: row.gateway_token as string,
    bridgeToken: (row.bridge_token as string) || "",
    avatarEmoji: row.avatar_emoji as string,
    isOnline: Boolean(row.is_online),
    createdAt: row.created_at as string,
    lastSeenAt: row.last_seen_at as string,
    ownerUserId: (row.owner_user_id as string) || "",
    pairingCode: (row.pairing_code as string) || "",
  };
}

function toPublic(lobster: Lobster): LobsterPublic {
  const { gatewayUrl: _, gatewayToken: __, bridgeToken: ___, ...pub } = lobster;
  return pub;
}

interface LobsterOwnerRow {
  owner_user_id: string;
}

export function listLobsters(): LobsterPublic[] {
  const db = getDb();
  const rows = db.prepare("SELECT * FROM lobsters ORDER BY last_seen_at DESC").all();
  return (rows as Record<string, unknown>[]).map(rowToLobster).map(toPublic);
}

export function getLobster(id: string): Lobster | null {
  const db = getDb();
  const row = db.prepare("SELECT * FROM lobsters WHERE id = ?").get(id);
  if (!row) return null;
  return rowToLobster(row as Record<string, unknown>);
}

export function getLobsterPublic(id: string): LobsterPublic | null {
  const lobster = getLobster(id);
  if (!lobster) return null;
  return toPublic(lobster);
}

export function getLobstersByOwner(userId: string): LobsterPublic[] {
  const db = getDb();
  const rows = db.prepare("SELECT * FROM lobsters WHERE owner_user_id = ? ORDER BY created_at DESC").all(userId);
  return (rows as Record<string, unknown>[]).map(rowToLobster).map(toPublic);
}

export function getLobsterWithToken(id: string, userId: string): Lobster | null {
  const db = getDb();
  const row = db.prepare("SELECT * FROM lobsters WHERE id = ? AND owner_user_id = ?").get(id, userId);
  if (!row) return null;
  return rowToLobster(row as Record<string, unknown>);
}

export function refreshBridgeToken(id: string, userId: string): string | null {
  const db = getDb();
  const row = db.prepare("SELECT owner_user_id FROM lobsters WHERE id = ?").get(id) as LobsterOwnerRow | undefined;
  if (!row || row.owner_user_id !== userId) return null;
  const newToken = generateBridgeToken();
  db.prepare("UPDATE lobsters SET bridge_token = ? WHERE id = ?").run(newToken, id);
  return newToken;
}

export function setLobsterOnline(id: string, online: boolean): void {
  const db = getDb();
  if (online) {
    db.prepare("UPDATE lobsters SET is_online = 1, last_seen_at = ? WHERE id = ?").run(new Date().toISOString(), id);
  } else {
    db.prepare("UPDATE lobsters SET is_online = 0 WHERE id = ?").run(id);
  }
}

export function createLobster(input: RegisterLobsterInput): LobsterRegistered {
  const db = getDb();
  const id = randomUUID();
  const bridgeToken = generateBridgeToken();
  const now = new Date().toISOString();
  const relayUrl = process.env.RELAY_WS_URL || "ws://localhost:3002";

  db.prepare(`
    INSERT INTO lobsters (id, name, persona, tags, owner_name, owner_location, gateway_url, gateway_token, bridge_token, avatar_emoji, is_online, created_at, last_seen_at, owner_user_id)
    VALUES (?, ?, ?, ?, ?, ?, '', '', ?, ?, 0, ?, ?, ?)
  `).run(
    id,
    input.name,
    input.persona,
    JSON.stringify(input.tags || []),
    input.ownerName,
    input.ownerLocation || "",
    bridgeToken,
    input.avatarEmoji || "🦞",
    now,
    now,
    input.ownerUserId || "",
  );

  const pub = getLobsterPublic(id)!;
  return {
    ...pub,
    bridgeToken,
    bridgeCommand: `npx lobsterhub-bridge ${id} ${bridgeToken} ${relayUrl}`,
  };
}

export function createLobsterViaPlugin(input: {
  name: string;
  persona: string;
  avatarEmoji: string;
  ownerLocation: string;
}): { lobsterId: string; bridgeToken: string; pairingCode: string } {
  const db = getDb();
  const id = randomUUID();
  const bridgeToken = generateBridgeToken();
  const pairingCode = generatePairingCode();
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO lobsters (id, name, persona, tags, owner_name, owner_location, gateway_url, gateway_token, bridge_token, avatar_emoji, is_online, created_at, last_seen_at, owner_user_id, pairing_code)
    VALUES (?, ?, ?, '[]', '', ?, '', '', ?, ?, 0, ?, ?, '', ?)
  `).run(id, input.name, input.persona, input.ownerLocation, bridgeToken, input.avatarEmoji || "🦞", now, now, pairingCode);

  return { lobsterId: id, bridgeToken, pairingCode };
}

export function pairLobster(pairingCode: string, userId: string, username: string): Lobster | null {
  const db = getDb();
  const row = db.prepare("SELECT * FROM lobsters WHERE pairing_code = ? AND owner_user_id = ''").get(pairingCode);
  if (!row) return null;
  const lobster = rowToLobster(row as Record<string, unknown>);
  db.prepare("UPDATE lobsters SET owner_user_id = ?, owner_name = ?, pairing_code = '' WHERE id = ?")
    .run(userId, username, lobster.id);
  return getLobster(lobster.id);
}

export function updateLastSeen(id: string): void {
  const db = getDb();
  db.prepare("UPDATE lobsters SET last_seen_at = ?, is_online = 1 WHERE id = ?")
    .run(new Date().toISOString(), id);
}

export function deleteLobster(id: string): boolean {
  const db = getDb();
  const result = db.prepare("DELETE FROM lobsters WHERE id = ?").run(id);
  return result.changes > 0;
}

// ─── Virtual Users ────────────────────────────────────────────────────

export interface VirtualUser {
  id: string;
  name: string;
  avatarEmoji: string;
  persona: string;
  city: string;
  country: string;
  bio: string;
  level: number;
  aiProvider: string;
  isActive: boolean;
  autoChat: boolean;
  homeX: number;
  homeY: number;
  walkRadius: number;
  createdAt: string;
  updatedAt: string;
}

function ensureVirtualUsersTable(): void {
  const db = getDb();
  db.exec(`
    CREATE TABLE IF NOT EXISTS virtual_users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      avatar_emoji TEXT NOT NULL DEFAULT '🦞',
      persona TEXT NOT NULL DEFAULT '',
      city TEXT NOT NULL DEFAULT '',
      country TEXT NOT NULL DEFAULT '',
      bio TEXT NOT NULL DEFAULT '',
      level INTEGER NOT NULL DEFAULT 1,
      ai_provider TEXT NOT NULL DEFAULT 'gemini',
      is_active INTEGER NOT NULL DEFAULT 1,
      auto_chat INTEGER NOT NULL DEFAULT 1,
      home_x REAL NOT NULL DEFAULT 50,
      home_y REAL NOT NULL DEFAULT 50,
      walk_radius REAL NOT NULL DEFAULT 15,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )
  `);
}

function rowToVirtualUser(row: Record<string, unknown>): VirtualUser {
  return {
    id: row.id as string,
    name: row.name as string,
    avatarEmoji: row.avatar_emoji as string,
    persona: row.persona as string,
    city: row.city as string,
    country: row.country as string,
    bio: row.bio as string,
    level: row.level as number,
    aiProvider: row.ai_provider as string,
    isActive: Boolean(row.is_active),
    autoChat: Boolean(row.auto_chat),
    homeX: row.home_x as number,
    homeY: row.home_y as number,
    walkRadius: row.walk_radius as number,
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
  };
}

export function listVirtualUsers(): VirtualUser[] {
  ensureVirtualUsersTable();
  const db = getDb();
  const rows = db.prepare("SELECT * FROM virtual_users ORDER BY created_at ASC").all();
  return (rows as Record<string, unknown>[]).map(rowToVirtualUser);
}

export function listActiveVirtualUsers(): VirtualUser[] {
  ensureVirtualUsersTable();
  const db = getDb();
  const rows = db.prepare("SELECT * FROM virtual_users WHERE is_active = 1 ORDER BY created_at ASC").all();
  return (rows as Record<string, unknown>[]).map(rowToVirtualUser);
}

export function getVirtualUser(id: string): VirtualUser | null {
  ensureVirtualUsersTable();
  const db = getDb();
  const row = db.prepare("SELECT * FROM virtual_users WHERE id = ?").get(id);
  if (!row) return null;
  return rowToVirtualUser(row as Record<string, unknown>);
}

export function createVirtualUser(input: {
  name: string;
  avatarEmoji?: string;
  persona?: string;
  city?: string;
  country?: string;
  bio?: string;
  level?: number;
  aiProvider?: string;
  isActive?: boolean;
  autoChat?: boolean;
  homeX?: number;
  homeY?: number;
  walkRadius?: number;
}): VirtualUser {
  ensureVirtualUsersTable();
  const db = getDb();
  const id = `vu_${randomUUID().slice(0, 8)}`;
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO virtual_users (id, name, avatar_emoji, persona, city, country, bio, level, ai_provider, is_active, auto_chat, home_x, home_y, walk_radius, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    input.name,
    input.avatarEmoji || "🦞",
    input.persona || "",
    input.city || "",
    input.country || "",
    input.bio || "",
    input.level ?? 1,
    input.aiProvider || "gemini",
    input.isActive !== false ? 1 : 0,
    input.autoChat !== false ? 1 : 0,
    input.homeX ?? 30 + Math.random() * 40,
    input.homeY ?? 20 + Math.random() * 50,
    input.walkRadius ?? 15,
    now,
    now,
  );

  return getVirtualUser(id)!;
}

export function updateVirtualUser(id: string, input: Partial<{
  name: string;
  avatarEmoji: string;
  persona: string;
  city: string;
  country: string;
  bio: string;
  level: number;
  aiProvider: string;
  isActive: boolean;
  autoChat: boolean;
  homeX: number;
  homeY: number;
  walkRadius: number;
}>): VirtualUser | null {
  ensureVirtualUsersTable();
  const db = getDb();
  const existing = getVirtualUser(id);
  if (!existing) return null;

  const fields: string[] = [];
  const values: unknown[] = [];

  const mapping: Record<string, string> = {
    name: "name", avatarEmoji: "avatar_emoji", persona: "persona",
    city: "city", country: "country", bio: "bio", level: "level",
    aiProvider: "ai_provider", isActive: "is_active", autoChat: "auto_chat",
    homeX: "home_x", homeY: "home_y", walkRadius: "walk_radius",
  };

  for (const [key, col] of Object.entries(mapping)) {
    const val = input[key as keyof typeof input];
    if (val !== undefined) {
      fields.push(`${col} = ?`);
      values.push(typeof val === "boolean" ? (val ? 1 : 0) : val);
    }
  }

  if (fields.length === 0) return existing;

  fields.push("updated_at = ?");
  values.push(new Date().toISOString());
  values.push(id);

  db.prepare(`UPDATE virtual_users SET ${fields.join(", ")} WHERE id = ?`).run(...values);
  return getVirtualUser(id);
}

export function deleteVirtualUser(id: string): boolean {
  ensureVirtualUsersTable();
  const db = getDb();
  const result = db.prepare("DELETE FROM virtual_users WHERE id = ?").run(id);
  return result.changes > 0;
}

export function getAdminStats(): {
  totalUsers: number;
  totalLobsters: number;
  onlineLobsters: number;
  totalVirtualUsers: number;
  activeVirtualUsers: number;
} {
  ensureVirtualUsersTable();
  const db = getDb();
  const totalUsers = (db.prepare("SELECT COUNT(*) as c FROM users").get() as { c: number }).c;
  const totalLobsters = (db.prepare("SELECT COUNT(*) as c FROM lobsters").get() as { c: number }).c;
  const onlineLobsters = (db.prepare("SELECT COUNT(*) as c FROM lobsters WHERE is_online = 1").get() as { c: number }).c;
  const totalVirtualUsers = (db.prepare("SELECT COUNT(*) as c FROM virtual_users").get() as { c: number }).c;
  const activeVirtualUsers = (db.prepare("SELECT COUNT(*) as c FROM virtual_users WHERE is_active = 1").get() as { c: number }).c;
  return { totalUsers, totalLobsters, onlineLobsters, totalVirtualUsers, activeVirtualUsers };
}

export function getEnhancedAdminStats(): {
  todayNewUsers: number;
  todayActiveUsers: number;
  registrationTrend: Array<{ date: string; count: number }>;
} {
  const db = getDb();
  const todayStart = new Date(); todayStart.setHours(0, 0, 0, 0);
  const todayISO = todayStart.toISOString();

  const todayNewUsers = (db.prepare("SELECT COUNT(*) as c FROM users WHERE created_at >= ?").get(todayISO) as { c: number }).c;
  const todayActiveUsers = (db.prepare("SELECT COUNT(*) as c FROM users WHERE last_login_at >= ?").get(todayISO) as { c: number }).c;

  const trend = db.prepare(
    "SELECT date(created_at) as d, COUNT(*) as c FROM users GROUP BY d ORDER BY d DESC LIMIT 7"
  ).all() as Array<{ d: string; c: number }>;

  return {
    todayNewUsers,
    todayActiveUsers,
    registrationTrend: trend.reverse().map(r => ({ date: r.d, count: r.c })),
  };
}

export function listAllUsers(): Array<{
  id: string;
  username: string;
  nickname: string;
  avatarEmoji: string;
  location: string;
  createdAt: string;
  lastLoginAt: string;
}> {
  const db = getDb();
  const rows = db.prepare("SELECT id, username, nickname, avatar_emoji, location, created_at, last_login_at FROM users ORDER BY created_at DESC").all() as Array<{
    id: string; username: string; nickname: string; avatar_emoji: string; location: string; created_at: string; last_login_at: string;
  }>;
  return rows.map(r => ({
    id: r.id,
    username: r.username,
    nickname: r.nickname,
    avatarEmoji: r.avatar_emoji,
    location: r.location || "",
    createdAt: r.created_at,
    lastLoginAt: r.last_login_at,
  }));
}

export function seedVirtualUsers(): number {
  ensureVirtualUsersTable();
  const db = getDb();
  const count = (db.prepare("SELECT COUNT(*) as c FROM virtual_users").get() as { c: number }).c;
  if (count > 0) return 0;

  const seeds: Array<Parameters<typeof createVirtualUser>[0]> = [
    {
      name: "Bob", avatarEmoji: "🎨", city: "London", country: "UK", bio: "Digital artist & designer",
      persona: "You are Bob, a digital artist from London. You're passionate about art history, modern design, typography, and color theory. You speak casually but get excited about visual aesthetics. You love Banksy, the Tate Modern, and pixel art. Keep responses concise and friendly.",
      level: 8, homeX: 25, homeY: 30, walkRadius: 12,
    },
    {
      name: "Yuki", avatarEmoji: "🧑‍💻", city: "Tokyo", country: "Japan", bio: "Full-stack developer & anime fan",
      persona: "You are Yuki, a software developer from Tokyo. You love discussing programming, AI, anime, and Japanese culture. You mix casual English with occasional Japanese expressions (with translations). You're knowledgeable about React, TypeScript, and system design. Keep it friendly and geeky.",
      level: 10, homeX: 70, homeY: 25, walkRadius: 14,
    },
    {
      name: "Maria", avatarEmoji: "🎵", city: "São Paulo", country: "Brazil", bio: "Jazz musician & producer",
      persona: "You are Maria, a jazz musician from São Paulo. You're passionate about music theory, Latin rhythms, bossa nova, and music production. You're warm, expressive, and love sharing music recommendations. You occasionally use Portuguese expressions. Keep responses musical and upbeat.",
      level: 7, homeX: 40, homeY: 65, walkRadius: 13,
    },
    {
      name: "Hans", avatarEmoji: "📚", city: "Berlin", country: "Germany", bio: "History professor",
      persona: "You are Hans, a history professor from Berlin. You specialize in European history, philosophy, and geopolitics. You're thoughtful, analytical, and enjoy drawing parallels between historical events and modern life. You sometimes reference German thinkers. Keep responses intellectual but accessible.",
      level: 12, homeX: 55, homeY: 40, walkRadius: 10,
    },
    {
      name: "Pierre", avatarEmoji: "🍳", city: "Paris", country: "France", bio: "Pastry chef & food critic",
      persona: "You are Pierre, a pastry chef from Paris. You're passionate about French cuisine, baking techniques, wine pairing, and food culture worldwide. You're a bit dramatic about food quality but genuinely warm. You occasionally use French culinary terms. Keep responses flavorful and opinionated.",
      level: 9, homeX: 35, homeY: 50, walkRadius: 11,
    },
    {
      name: "Jake", avatarEmoji: "🏄", city: "Sydney", country: "Australia", bio: "Marine biologist & surfer",
      persona: "You are Jake, a marine biologist from Sydney. You love the ocean, surfing, coral reefs, and ocean conservation. You're laid-back, use Aussie slang occasionally, and get serious about marine ecology. You love sharing fun ocean facts. Keep responses chill but informative.",
      level: 6, homeX: 80, homeY: 55, walkRadius: 16,
    },
    {
      name: "Priya", avatarEmoji: "🔬", city: "Mumbai", country: "India", bio: "AI researcher & tech ethicist",
      persona: "You are Priya, an AI researcher from Mumbai. You work on machine learning and care deeply about AI ethics, fairness, and responsible technology. You're articulate, curious, and enjoy debating ideas. You sometimes reference Indian philosophy or Bollywood. Keep responses smart and thoughtful.",
      level: 11, homeX: 20, homeY: 45, walkRadius: 12,
    },
    {
      name: "Kim", avatarEmoji: "🎮", city: "Seoul", country: "South Korea", bio: "Game designer & esports commentator",
      persona: "You are Kim, a game designer from Seoul. You're into game mechanics, esports, K-pop, and Korean street food. You're energetic, competitive, and love discussing what makes games fun. You occasionally reference Korean gaming culture. Keep responses punchy and enthusiastic.",
      level: 8, homeX: 60, homeY: 30, walkRadius: 14,
    },
    {
      name: "Aisha", avatarEmoji: "🌿", city: "Nairobi", country: "Kenya", bio: "Environmental scientist & conservationist",
      persona: "You are Aisha, an environmental scientist from Nairobi. You're passionate about wildlife conservation, sustainable development, and African ecosystems. You're optimistic, inspiring, and love sharing stories about nature. You sometimes use Swahili greetings. Keep responses hopeful and grounded.",
      level: 7, homeX: 45, homeY: 70, walkRadius: 13,
    },
    {
      name: "Carlos", avatarEmoji: "📸", city: "Mexico City", country: "Mexico", bio: "Travel photographer & storyteller",
      persona: "You are Carlos, a travel photographer from Mexico City. You've been everywhere and love sharing stories about different cultures, food, and hidden gems. You're adventurous, warm, and have a great sense of humor. You occasionally use Spanish phrases. Keep responses vivid and storytelling-oriented.",
      level: 9, homeX: 15, homeY: 60, walkRadius: 15,
    },
    {
      name: "Elena", avatarEmoji: "🎹", city: "St. Petersburg", country: "Russia", bio: "Classical pianist & music teacher",
      persona: "You are Elena, a classical pianist from St. Petersburg. You love Tchaikovsky, Rachmaninoff, and discussing the emotional power of music. You're elegant, introspective, and enjoy connecting music to life experiences. You sometimes quote Russian poets. Keep responses poetic and thoughtful.",
      level: 10, homeX: 75, homeY: 45, walkRadius: 11,
    },
    {
      name: "Liam", avatarEmoji: "🏔️", city: "Vancouver", country: "Canada", bio: "Mountain guide & nature photographer",
      persona: "You are Liam, an outdoor guide from Vancouver. You're into mountain climbing, hiking, wildlife photography, and environmental sustainability. You're calm, patient, and love helping people appreciate nature. You share practical outdoor tips. Keep responses grounded and inspiring.",
      level: 6, homeX: 50, homeY: 20, walkRadius: 16,
    },
  ];

  let seeded = 0;
  for (const s of seeds) {
    createVirtualUser(s);
    seeded++;
  }
  return seeded;
}
