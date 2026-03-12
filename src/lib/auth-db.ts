import Database from "better-sqlite3";
import path from "path";
import { randomUUID } from "crypto";
import bcrypt from "bcryptjs";

const DB_PATH = path.join(process.cwd(), "lobsterhub.db");

let _db: Database.Database | null = null;

function getDb(): Database.Database {
  if (!_db) {
    _db = new Database(DB_PATH);
    _db.pragma("journal_mode = WAL");
  }
  _db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      nickname TEXT NOT NULL,
      avatar_emoji TEXT NOT NULL DEFAULT '🦞',
      created_at TEXT NOT NULL,
      last_login_at TEXT NOT NULL
    )
  `);
  try {
    _db.exec("ALTER TABLE users ADD COLUMN location TEXT DEFAULT ''");
  } catch {}
  return _db;
}

export interface User {
  id: string;
  username: string;
  nickname: string;
  avatarEmoji: string;
  createdAt: string;
  lastLoginAt: string;
  location: string;
}

interface UserRow {
  id: string;
  username: string;
  password_hash: string;
  nickname: string;
  avatar_emoji: string;
  created_at: string;
  last_login_at: string;
  location: string;
}

function rowToUser(row: UserRow): User {
  return {
    id: row.id,
    username: row.username,
    nickname: row.nickname,
    avatarEmoji: row.avatar_emoji,
    createdAt: row.created_at,
    lastLoginAt: row.last_login_at,
    location: row.location || "",
  };
}

const AVATAR_EMOJIS = ["🦞", "🦀", "🦐", "🐙", "🐚", "🐠", "🐡", "🐳", "🐬", "🦈", "🐢", "🦑"];

function randomAvatarEmoji(): string {
  return AVATAR_EMOJIS[Math.floor(Math.random() * AVATAR_EMOJIS.length)];
}

export async function createUser(
  username: string,
  password: string,
  nickname?: string,
  location?: string
): Promise<{ user: User } | { error: string }> {
  const db = getDb();

  const existing = db.prepare("SELECT id FROM users WHERE username = ?").get(username);
  if (existing) {
    return { error: "用户名已被占用" };
  }

  if (username.length < 3 || username.length > 20) {
    return { error: "用户名长度需要 3-20 个字符" };
  }
  if (!/^[a-zA-Z0-9_]+$/.test(username)) {
    return { error: "用户名只能包含字母、数字和下划线" };
  }
  if (password.length < 6) {
    return { error: "密码长度不能少于 6 位" };
  }

  const id = randomUUID();
  const passwordHash = await bcrypt.hash(password, 10);
  const now = new Date().toISOString();
  const displayName = nickname || username;
  const emoji = randomAvatarEmoji();

  db.prepare(`
    INSERT INTO users (id, username, password_hash, nickname, avatar_emoji, location, created_at, last_login_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, username, passwordHash, displayName, emoji, location || "", now, now);

  const user = getUserById(id)!;
  return { user };
}

export async function verifyUser(
  username: string,
  password: string
): Promise<{ user: User } | { error: string }> {
  const db = getDb();
  const row = db.prepare("SELECT * FROM users WHERE username = ?").get(username) as UserRow | undefined;
  if (!row) {
    return { error: "用户名或密码错误" };
  }

  const valid = await bcrypt.compare(password, row.password_hash);
  if (!valid) {
    return { error: "用户名或密码错误" };
  }

  db.prepare("UPDATE users SET last_login_at = ? WHERE id = ?")
    .run(new Date().toISOString(), row.id);

  return { user: rowToUser(row) };
}

export function getUserById(id: string): User | null {
  const db = getDb();
  const row = db.prepare("SELECT * FROM users WHERE id = ?").get(id) as UserRow | undefined;
  if (!row) return null;
  return rowToUser(row);
}

export function getUserByUsername(username: string): User | null {
  const db = getDb();
  const row = db.prepare("SELECT * FROM users WHERE username = ?").get(username) as UserRow | undefined;
  if (!row) return null;
  return rowToUser(row);
}

export function updateUserProfile(
  id: string,
  updates: { nickname?: string; avatarEmoji?: string; location?: string }
): User | null {
  const db = getDb();
  const user = getUserById(id);
  if (!user) return null;

  if (updates.nickname) {
    db.prepare("UPDATE users SET nickname = ? WHERE id = ?").run(updates.nickname, id);
  }
  if (updates.avatarEmoji) {
    db.prepare("UPDATE users SET avatar_emoji = ? WHERE id = ?").run(updates.avatarEmoji, id);
  }
  if (updates.location !== undefined) {
    db.prepare("UPDATE users SET location = ? WHERE id = ?").run(updates.location, id);
  }

  return getUserById(id);
}
