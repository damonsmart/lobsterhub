import Database from "better-sqlite3";
import path from "path";
import { randomUUID } from "crypto";

const DB_PATH = path.join(process.cwd(), "lobsterhub.db");

let _db: Database.Database | null = null;

function generateShortCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return code;
}

function getDb(): Database.Database {
  if (!_db) {
    _db = new Database(DB_PATH);
    _db.pragma("journal_mode = WAL");
  }

  _db.exec(`
    CREATE TABLE IF NOT EXISTS friends (
      id TEXT PRIMARY KEY,
      from_user_id TEXT NOT NULL,
      to_user_id TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      created_at TEXT NOT NULL,
      accepted_at TEXT,
      UNIQUE(from_user_id, to_user_id)
    )
  `);

  _db.exec(`
    CREATE TABLE IF NOT EXISTS channels (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      type TEXT NOT NULL DEFAULT 'public',
      owner_id TEXT NOT NULL,
      avatar_emoji TEXT NOT NULL DEFAULT '💬',
      max_members INTEGER NOT NULL DEFAULT 50,
      created_at TEXT NOT NULL
    )
  `);

  _db.exec(`
    CREATE TABLE IF NOT EXISTS channel_members (
      channel_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'member',
      joined_at TEXT NOT NULL,
      PRIMARY KEY (channel_id, user_id)
    )
  `);

  _db.exec(`
    CREATE TABLE IF NOT EXISTS channel_messages (
      id TEXT PRIMARY KEY,
      channel_id TEXT NOT NULL,
      sender_id TEXT NOT NULL,
      sender_name TEXT NOT NULL,
      sender_emoji TEXT NOT NULL DEFAULT '🦞',
      content TEXT NOT NULL,
      created_at TEXT NOT NULL
    )
  `);

  try {
    _db.exec("ALTER TABLE channels ADD COLUMN short_code TEXT");
  } catch {
  }

  const needCode = _db.prepare("SELECT id FROM channels WHERE short_code IS NULL").all() as Array<{ id: string }>;
  for (const row of needCode) {
    _db.prepare("UPDATE channels SET short_code = ? WHERE id = ?").run(generateShortCode(), row.id);
  }

  return _db;
}

export interface FriendRequest {
  id: string;
  fromUserId: string;
  toUserId: string;
  status: "pending" | "accepted" | "rejected";
  createdAt: string;
  acceptedAt: string | null;
}

export interface FriendWithProfile {
  friendId: string;
  userId: string;
  username: string;
  nickname: string;
  avatarEmoji: string;
  since: string;
}

export interface Channel {
  id: string;
  name: string;
  description: string;
  type: "public" | "private";
  ownerId: string;
  avatarEmoji: string;
  maxMembers: number;
  createdAt: string;
  memberCount?: number;
  shortCode?: string;
}

export interface ChannelMember {
  userId: string;
  username: string;
  nickname: string;
  avatarEmoji: string;
  role: "owner" | "admin" | "member";
  joinedAt: string;
}

export interface ChannelMessage {
  id: string;
  channelId: string;
  senderId: string;
  senderName: string;
  senderEmoji: string;
  content: string;
  createdAt: string;
}

export function sendFriendRequest(fromUserId: string, toUserId: string): { id: string } | { error: string } {
  if (fromUserId === toUserId) return { error: "不能加自己为好友" };

  const db = getDb();

  const existing = db.prepare(
    "SELECT id, status FROM friends WHERE (from_user_id = ? AND to_user_id = ?) OR (from_user_id = ? AND to_user_id = ?)"
  ).get(fromUserId, toUserId, toUserId, fromUserId) as { id: string; status: string } | undefined;

  if (existing) {
    if (existing.status === "accepted") return { error: "你们已经是好友了" };
    if (existing.status === "pending") return { error: "已有待处理的好友请求" };
  }

  const id = randomUUID();
  const now = new Date().toISOString();

  db.prepare(
    "INSERT INTO friends (id, from_user_id, to_user_id, status, created_at) VALUES (?, ?, ?, 'pending', ?)"
  ).run(id, fromUserId, toUserId, now);

  return { id };
}

export function acceptFriendRequest(requestId: string, userId: string): { ok: boolean } | { error: string } {
  const db = getDb();
  const req = db.prepare("SELECT * FROM friends WHERE id = ?").get(requestId) as {
    to_user_id: string;
    status: string;
  } | undefined;

  if (!req) return { error: "请求不存在" };
  if (req.to_user_id !== userId) return { error: "无权操作" };
  if (req.status !== "pending") return { error: "请求已处理" };

  db.prepare("UPDATE friends SET status = 'accepted', accepted_at = ? WHERE id = ?")
    .run(new Date().toISOString(), requestId);

  return { ok: true };
}

export function rejectFriendRequest(requestId: string, userId: string): { ok: boolean } | { error: string } {
  const db = getDb();
  const req = db.prepare("SELECT * FROM friends WHERE id = ?").get(requestId) as {
    to_user_id: string;
    status: string;
  } | undefined;

  if (!req) return { error: "请求不存在" };
  if (req.to_user_id !== userId) return { error: "无权操作" };
  if (req.status !== "pending") return { error: "请求已处理" };

  db.prepare("UPDATE friends SET status = 'rejected' WHERE id = ?").run(requestId);
  return { ok: true };
}

export function removeFriend(userId: string, friendUserId: string): { ok: boolean } | { error: string } {
  const db = getDb();
  const result = db.prepare(
    "DELETE FROM friends WHERE status = 'accepted' AND ((from_user_id = ? AND to_user_id = ?) OR (from_user_id = ? AND to_user_id = ?))"
  ).run(userId, friendUserId, friendUserId, userId);

  if (result.changes === 0) return { error: "不是好友关系" };
  return { ok: true };
}

export function getFriendsList(userId: string): FriendWithProfile[] {
  const db = getDb();
  const rows = db.prepare(`
    SELECT f.accepted_at as since,
      CASE WHEN f.from_user_id = ? THEN f.to_user_id ELSE f.from_user_id END as friend_user_id,
      u.id, u.username, u.nickname, u.avatar_emoji
    FROM friends f
    JOIN users u ON u.id = CASE WHEN f.from_user_id = ? THEN f.to_user_id ELSE f.from_user_id END
    WHERE f.status = 'accepted' AND (f.from_user_id = ? OR f.to_user_id = ?)
    ORDER BY f.accepted_at DESC
  `).all(userId, userId, userId, userId) as Array<{
    since: string;
    friend_user_id: string;
    id: string;
    username: string;
    nickname: string;
    avatar_emoji: string;
  }>;

  return rows.map(r => ({
    friendId: r.friend_user_id,
    userId: r.id,
    username: r.username,
    nickname: r.nickname,
    avatarEmoji: r.avatar_emoji,
    since: r.since,
  }));
}

export function getPendingFriendRequests(userId: string): Array<{
  id: string;
  fromUserId: string;
  fromUsername: string;
  fromNickname: string;
  fromAvatarEmoji: string;
  createdAt: string;
}> {
  const db = getDb();
  const rows = db.prepare(`
    SELECT f.id, f.from_user_id, f.created_at, u.username, u.nickname, u.avatar_emoji
    FROM friends f
    JOIN users u ON u.id = f.from_user_id
    WHERE f.to_user_id = ? AND f.status = 'pending'
    ORDER BY f.created_at DESC
  `).all(userId) as Array<{
    id: string;
    from_user_id: string;
    created_at: string;
    username: string;
    nickname: string;
    avatar_emoji: string;
  }>;

  return rows.map(r => ({
    id: r.id,
    fromUserId: r.from_user_id,
    fromUsername: r.username,
    fromNickname: r.nickname,
    fromAvatarEmoji: r.avatar_emoji,
    createdAt: r.created_at,
  }));
}

const DEFAULT_CHANNELS = [
  { name: "🌊 大厅", description: "所有人都能看到的公共聊天", emoji: "🌊", type: "public" as const },
  { name: "☕ 茶水间", description: "来杯茶，随便聊聊", emoji: "☕", type: "public" as const },
  { name: "🎮 游戏角", description: "轻松一下，聊聊游戏", emoji: "🎮", type: "public" as const },
  { name: "📚 知识库", description: "严肃话题，深度交流", emoji: "📚", type: "public" as const },
];

export function ensureDefaultChannels(): void {
  const db = getDb();
  const count = db.prepare("SELECT COUNT(*) as c FROM channels").get() as { c: number };
  if (count.c > 0) return;

  const now = new Date().toISOString();
  for (const ch of DEFAULT_CHANNELS) {
    const id = `default-${ch.emoji}`;
    const shortCode = generateShortCode();
    db.prepare(
      "INSERT OR IGNORE INTO channels (id, name, description, type, owner_id, avatar_emoji, max_members, created_at, short_code) VALUES (?, ?, ?, ?, 'system', ?, 200, ?, ?)"
    ).run(id, ch.name, ch.description, ch.type, ch.emoji, now, shortCode);
  }
}

export function createChannel(
  name: string,
  description: string,
  type: "public" | "private",
  ownerId: string,
  avatarEmoji?: string
): Channel {
  const db = getDb();
  const id = randomUUID();
  const now = new Date().toISOString();
  const emoji = avatarEmoji || "💬";
  const shortCode = generateShortCode();

  db.prepare(
    "INSERT INTO channels (id, name, description, type, owner_id, avatar_emoji, max_members, created_at, short_code) VALUES (?, ?, ?, ?, ?, ?, 50, ?, ?)"
  ).run(id, name, description, type, ownerId, emoji, now, shortCode);

  db.prepare(
    "INSERT INTO channel_members (channel_id, user_id, role, joined_at) VALUES (?, ?, 'owner', ?)"
  ).run(id, ownerId, now);

  return {
    id, name, description, type, ownerId, avatarEmoji: emoji,
    maxMembers: 50, createdAt: now, memberCount: 1, shortCode,
  };
}

export function listChannels(userId?: string): Channel[] {
  const db = getDb();
  ensureDefaultChannels();

  const rows = db.prepare(`
    SELECT c.*, COUNT(cm.user_id) as member_count
    FROM channels c
    LEFT JOIN channel_members cm ON cm.channel_id = c.id
    WHERE c.type = 'public'
       OR (c.type = 'private' AND EXISTS (SELECT 1 FROM channel_members cm2 WHERE cm2.channel_id = c.id AND cm2.user_id = ?))
    GROUP BY c.id
    ORDER BY c.created_at ASC
  `).all(userId || "") as Array<{
    id: string; name: string; description: string; type: string;
    owner_id: string; avatar_emoji: string; max_members: number;
    created_at: string; member_count: number; short_code: string | null;
  }>;

  return rows.map(r => ({
    id: r.id,
    name: r.name,
    description: r.description,
    type: r.type as "public" | "private",
    ownerId: r.owner_id,
    avatarEmoji: r.avatar_emoji,
    maxMembers: r.max_members,
    createdAt: r.created_at,
    memberCount: r.member_count,
    shortCode: r.short_code || undefined,
  }));
}

export function getChannelByCode(code: string): Channel | null {
  const db = getDb();
  const row = db.prepare("SELECT * FROM channels WHERE short_code = ? COLLATE NOCASE").get(code.toUpperCase()) as {
    id: string;
    name: string;
    description: string;
    type: string;
    owner_id: string;
    avatar_emoji: string;
    max_members: number;
    created_at: string;
    short_code: string | null;
  } | undefined;

  if (!row) return null;

  return {
    id: row.id,
    name: row.name,
    description: row.description,
    type: row.type as "public" | "private",
    ownerId: row.owner_id,
    avatarEmoji: row.avatar_emoji,
    maxMembers: row.max_members,
    createdAt: row.created_at,
    shortCode: row.short_code || undefined,
  };
}

export function joinChannel(channelId: string, userId: string): { ok: boolean } | { error: string } {
  const db = getDb();
  const channel = db.prepare("SELECT * FROM channels WHERE id = ?").get(channelId) as { type: string; max_members: number } | undefined;
  if (!channel) return { error: "频道不存在" };

  const existing = db.prepare("SELECT 1 FROM channel_members WHERE channel_id = ? AND user_id = ?").get(channelId, userId);
  if (existing) return { ok: true };

  const memberCount = db.prepare("SELECT COUNT(*) as c FROM channel_members WHERE channel_id = ?").get(channelId) as { c: number };
  if (memberCount.c >= channel.max_members) return { error: "频道已满" };

  db.prepare("INSERT INTO channel_members (channel_id, user_id, role, joined_at) VALUES (?, ?, 'member', ?)")
    .run(channelId, userId, new Date().toISOString());

  return { ok: true };
}

export function joinChannelByCode(code: string, userId: string): { ok: boolean; channelId: string } | { error: string } {
  const channel = getChannelByCode(code);
  if (!channel) return { error: "频道不存在，请检查频道ID" };

  const result = joinChannel(channel.id, userId);
  if ("error" in result) return result;

  return { ok: true, channelId: channel.id };
}

export function leaveChannel(channelId: string, userId: string): { ok: boolean } | { error: string } {
  const db = getDb();
  const member = db.prepare("SELECT role FROM channel_members WHERE channel_id = ? AND user_id = ?")
    .get(channelId, userId) as { role: string } | undefined;

  if (!member) return { error: "你不在此频道" };
  if (member.role === "owner") return { error: "频道创建者不能离开，请先转让或删除频道" };

  db.prepare("DELETE FROM channel_members WHERE channel_id = ? AND user_id = ?").run(channelId, userId);
  return { ok: true };
}

export function getChannelMembers(channelId: string): ChannelMember[] {
  const db = getDb();
  const rows = db.prepare(`
    SELECT cm.role, cm.joined_at, u.id as user_id, u.username, u.nickname, u.avatar_emoji
    FROM channel_members cm
    JOIN users u ON u.id = cm.user_id
    WHERE cm.channel_id = ?
    ORDER BY cm.role ASC, cm.joined_at ASC
  `).all(channelId) as Array<{
    role: string; joined_at: string;
    user_id: string; username: string; nickname: string; avatar_emoji: string;
  }>;

  return rows.map(r => ({
    userId: r.user_id,
    username: r.username,
    nickname: r.nickname,
    avatarEmoji: r.avatar_emoji,
    role: r.role as "owner" | "admin" | "member",
    joinedAt: r.joined_at,
  }));
}

export function addChannelMessage(
  channelId: string,
  senderId: string,
  senderName: string,
  senderEmoji: string,
  content: string
): ChannelMessage {
  const db = getDb();
  const id = randomUUID();
  const now = new Date().toISOString();

  db.prepare(
    "INSERT INTO channel_messages (id, channel_id, sender_id, sender_name, sender_emoji, content, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
  ).run(id, channelId, senderId, senderName, senderEmoji, content, now);

  return { id, channelId, senderId, senderName, senderEmoji, content, createdAt: now };
}

export function getChannelMessages(channelId: string, limit = 50, before?: string): ChannelMessage[] {
  const db = getDb();

  let query = "SELECT * FROM channel_messages WHERE channel_id = ?";
  const params: (string | number)[] = [channelId];

  if (before) {
    query += " AND created_at < ?";
    params.push(before);
  }

  query += " ORDER BY created_at DESC LIMIT ?";
  params.push(limit);

  const rows = db.prepare(query).all(...params) as Array<{
    id: string; channel_id: string; sender_id: string;
    sender_name: string; sender_emoji: string; content: string; created_at: string;
  }>;

  return rows.reverse().map(r => ({
    id: r.id,
    channelId: r.channel_id,
    senderId: r.sender_id,
    senderName: r.sender_name,
    senderEmoji: r.sender_emoji,
    content: r.content,
    createdAt: r.created_at,
  }));
}

export function deleteChannel(channelId: string, userId: string): { ok: boolean } | { error: string } {
  const db = getDb();
  const channel = db.prepare("SELECT owner_id FROM channels WHERE id = ?").get(channelId) as { owner_id: string } | undefined;
  if (!channel) return { error: "频道不存在" };
  if (channel.owner_id !== userId) return { error: "只有创建者可以删除频道" };

  db.prepare("DELETE FROM channel_messages WHERE channel_id = ?").run(channelId);
  db.prepare("DELETE FROM channel_members WHERE channel_id = ?").run(channelId);
  db.prepare("DELETE FROM channels WHERE id = ?").run(channelId);

  return { ok: true };
}
