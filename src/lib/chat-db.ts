import Database from "better-sqlite3";
import path from "path";

const DB_PATH = path.join(process.cwd(), "lobsterhub.db");

export interface ChatHistoryRow {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
}

export interface ConversationSummary {
  targetId: string;
  targetName: string;
  targetEmoji: string;
  targetType: string;
  lastMessage: string;
  lastMessageRole: string;
  lastMessageTime: string;
  messageCount: number;
}

export function getChatHistory(userId: string, targetId: string, limit = 50): ChatHistoryRow[] {
  const db = new Database(DB_PATH, { readonly: true });
  try {
    const rows = db.prepare(`
      SELECT id, role, content, created_at as timestamp FROM chat_messages
      WHERE sender_id = ? AND target_id = ?
      ORDER BY created_at DESC LIMIT ?
    `).all(userId, targetId, limit) as Array<{ id: number; role: string; content: string; timestamp: string }>;
    return rows.reverse().map(r => ({
      id: `db-${r.id}`,
      role: r.role as "user" | "assistant",
      content: r.content,
      timestamp: r.timestamp,
    }));
  } finally {
    db.close();
  }
}

export function getConversationList(userId: string, limit = 20): ConversationSummary[] {
  const db = new Database(DB_PATH, { readonly: true });
  try {
    const rows = db.prepare(`
      SELECT
        cm.target_id,
        cm.content as last_message,
        cm.role as last_role,
        cm.created_at as last_time,
        sub.msg_count
      FROM chat_messages cm
      INNER JOIN (
        SELECT target_id, MAX(created_at) as max_time, COUNT(*) as msg_count
        FROM chat_messages
        WHERE sender_id = ?
        GROUP BY target_id
      ) sub ON cm.target_id = sub.target_id AND cm.created_at = sub.max_time
      WHERE cm.sender_id = ?
      ORDER BY cm.created_at DESC
      LIMIT ?
    `).all(userId, userId, limit) as Array<{
      target_id: string;
      last_message: string;
      last_role: string;
      last_time: string;
      msg_count: number;
    }>;

    return rows.map(r => {
      const meta = resolveTargetMeta(db, r.target_id);
      return {
        targetId: r.target_id,
        targetName: meta.name,
        targetEmoji: meta.emoji,
        targetType: meta.type,
        lastMessage: r.last_message,
        lastMessageRole: r.last_role,
        lastMessageTime: r.last_time,
        messageCount: r.msg_count,
      };
    });
  } finally {
    db.close();
  }
}

function resolveTargetMeta(db: Database.Database, targetId: string): { name: string; emoji: string; type: string } {
  const lobster = db.prepare("SELECT name, avatar_emoji FROM lobsters WHERE id = ?").get(targetId) as { name: string; avatar_emoji: string } | undefined;
  if (lobster) return { name: lobster.name, emoji: lobster.avatar_emoji, type: "lobster" };

  const user = db.prepare("SELECT nickname, avatar_emoji FROM users WHERE id = ?").get(targetId) as { nickname: string; avatar_emoji: string } | undefined;
  if (user) return { name: user.nickname, emoji: user.avatar_emoji, type: "visitor" };

  try {
    const vu = db.prepare("SELECT name, avatar_emoji FROM virtual_users WHERE id = ?").get(targetId) as { name: string; avatar_emoji: string } | undefined;
    if (vu) return { name: vu.name, emoji: vu.avatar_emoji, type: "lobster" };
  } catch {}

  if (targetId.startsWith("npc_")) {
    const npcNames: Record<string, { name: string; emoji: string }> = {
      npc_gossip: { name: "八卦哥", emoji: "📰" },
      npc_casino: { name: "赌场大亨", emoji: "🎰" },
      npc_fortune: { name: "神算子", emoji: "🔮" },
      npc_dj: { name: "DJ 虾", emoji: "🎵" },
      npc_scientist: { name: "疯狂博士", emoji: "🧪" },
    };
    const npc = npcNames[targetId];
    if (npc) return { ...npc, type: "npc" };
  }

  return { name: targetId.slice(0, 8), emoji: "🦞", type: "unknown" };
}
