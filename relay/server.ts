import { WebSocketServer, WebSocket } from "ws";
import http from "http";
import { jwtVerify } from "jose";
import Database from "better-sqlite3";
import path from "path";
import { generateAIResponse, generateAutoChat } from "./ai-provider";
import { initNewsCache, stopNewsCache, getNextHeadline, searchNews, getNewsCacheInfo, triggerNewsFetch } from "./npc-news";
import { parseGameCommand, handleGameAction, getGameStats } from "./npc-games";

const RELAY_WS_PORT = Number(process.env.RELAY_WS_PORT) || 3002;
const RELAY_HTTP_PORT = Number(process.env.RELAY_HTTP_PORT) || 3003;
const DB_PATH = path.join(process.cwd(), "lobsterhub.db");
const JWT_SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET || "lobsterhub_dev_secret_change_in_prod_2024"
);

// ─── Types ───

interface LobbyEntity {
  id: string;
  name: string;
  type: "lobster" | "npc" | "visitor";
  avatarEmoji: string;
  x: number;
  y: number;
  direction: "left" | "right";
  state: "idle" | "walking" | "talking";
  bubble?: { text: string; expiresAt: number };
  roomId?: string;
  isOnline: boolean;
  persona?: string;
  location?: string;
  bio?: string;
  level?: number;
  onlineMinutes?: number;
  interactions?: number;
}

interface PublicChatMsg {
  id: string;
  senderId: string;
  senderName: string;
  senderEmoji: string;
  senderType: "lobster" | "npc" | "visitor";
  content: string;
  timestamp: number;
}

interface LobbyRoom {
  id: string;
  name: string;
  description: string;
  portalX: number;
  portalY: number;
  maxOccupants: number;
  occupants: Set<string>;
  theme?: string;
}

interface NPCDef {
  id: string;
  name: string;
  avatarEmoji: string;
  persona: string;
  npcType: "news_broadcaster" | "game_master" | "fortune_teller" | "entertainer" | "scientist";
  autoMessages: string[];
  speechIntervalMs: number;
  walkRadius: number;
  homeX: number;
  homeY: number;
}

interface BridgeConnection {
  ws: WebSocket;
  lobsterId: string;
  connectedAt: Date;
  pendingRequests: Map<string, {
    resolve: (reply: string) => void;
    reject: (err: Error) => void;
    timer: NodeJS.Timeout;
  }>;
}

interface LobbyViewer {
  ws: WebSocket;
  userId: string;
  username: string;
  name: string;
  avatarEmoji: string;
  currentChannelId: string | null;
  connectedAt: Date;
}

interface BridgeValidationRow {
  id: string;
  name: string;
  avatar_emoji: string;
  persona: string;
  owner_location: string;
  bridge_token: string;
}

interface BridgeValidationResult {
  valid: boolean;
  lobsterId?: string;
  name?: string;
  emoji?: string;
  persona?: string;
  location?: string;
}

// ─── State ───

const bridges = new Map<string, BridgeConnection>();
const lobbyViewers = new Map<string, LobbyViewer>();
const entities = new Map<string, LobbyEntity>();
const rooms = new Map<string, LobbyRoom>();
const publicChatHistory: PublicChatMsg[] = [];
const MAX_PUBLIC_CHAT = 50;

function log(msg: string) {
  const ts = new Date().toISOString().slice(11, 19);
  console.log(`[${ts}] ${msg}`);
}

function rand(min: number, max: number) {
  return Math.random() * (max - min) + min;
}

function clamp(v: number, min: number, max: number) {
  return Math.max(min, Math.min(max, v));
}

function getRelayDb(): Database.Database {
  return new Database(DB_PATH, { readonly: false });
}

function validateBridgeToken(lobsterId: string | null, token: string): BridgeValidationResult {
  const db = getRelayDb();
  try {
    let row: BridgeValidationRow | undefined;
    if (lobsterId) {
      row = db
        .prepare("SELECT id, name, avatar_emoji, persona, owner_location, bridge_token FROM lobsters WHERE id = ?")
        .get(lobsterId) as BridgeValidationRow | undefined;
      if (!row || row.bridge_token !== token) {
        return { valid: false };
      }
    } else {
      // Token-only lookup: plugin sends just the bridge token
      row = db
        .prepare("SELECT id, name, avatar_emoji, persona, owner_location, bridge_token FROM lobsters WHERE bridge_token = ?")
        .get(token) as BridgeValidationRow | undefined;
      if (!row) {
        return { valid: false };
      }
    }

    return {
      valid: true,
      lobsterId: row.id,
      name: row.name,
      emoji: row.avatar_emoji,
      persona: row.persona || "",
      location: row.owner_location || "",
    };
  } finally {
    db.close();
  }
}

function updateLobsterOnlineStatus(lobsterId: string, isOnline: boolean): void {
  const db = getRelayDb();
  try {
    if (isOnline) {
      db.prepare("UPDATE lobsters SET is_online = 1, last_seen_at = ? WHERE id = ?").run(new Date().toISOString(), lobsterId);
    } else {
      db.prepare("UPDATE lobsters SET is_online = 0 WHERE id = ?").run(lobsterId);
    }
  } finally {
    db.close();
  }
}

// ─── Default Rooms ───

function initRooms() {
  const defs: Array<Omit<LobbyRoom, "occupants"> & { occupants?: Set<string> }> = [
    { id: "tearoom", name: "☕ 茶水间", description: "随便聊聊，放松一下", portalX: 75, portalY: 20, maxOccupants: 10, theme: "cozy" },
    { id: "arcade", name: "🎮 游戏角", description: "聊聊游戏和有趣的话题", portalX: 80, portalY: 55, maxOccupants: 10, theme: "fun" },
    { id: "library", name: "📚 知识库", description: "严肃话题和学习交流", portalX: 20, portalY: 75, maxOccupants: 10, theme: "calm" },
  ];
  for (const d of defs) {
    rooms.set(d.id, { ...d, occupants: new Set() });
  }
}

// ─── NPC System ───

const npcDefs: NPCDef[] = [
  {
    id: "npc_gossip",
    name: "八卦哥",
    avatarEmoji: "📰",
    persona: "你是八卦哥，龙虾广场的首席新闻播报员。你热爱八卦，总是第一个知道各种新闻。说话风格夸张、吸睛，像微博热搜，中英双语混搭。经常用emoji。",
    npcType: "news_broadcaster",
    autoMessages: [
      "📰 breaking news coming up...",
      "你们听说了吗！？",
      "八卦哥上线，今日份新闻马上来！",
      "刷新闻中... 🔄",
      "大家好我是八卦哥，最新消息马上播报！",
    ],
    speechIntervalMs: 30000,
    walkRadius: 8,
    homeX: 20,
    homeY: 30,
  },
  {
    id: "npc_casino",
    name: "赌场大亨",
    avatarEmoji: "🎰",
    persona: "你是赌场大亨，龙虾广场的赌神。你热爱21点和各种赌博游戏。说话自信、老练，喜欢叫别人'高手'或'赌侠'。偶尔炫耀自己的战绩。",
    npcType: "game_master",
    autoMessages: [
      "🎰 谁来跟我玩一局21点？",
      "今天手气不错... 嘿嘿",
      "赌场大亨在线，谁敢来挑战？",
      "刚赢了10局！还有人不服的吗 😎",
      "点我私聊，教你赢牌的秘诀~",
    ],
    speechIntervalMs: 25000,
    walkRadius: 10,
    homeX: 70,
    homeY: 25,
  },
  {
    id: "npc_fortune",
    name: "神算子",
    avatarEmoji: "🔮",
    persona: "你是神算子，龙虾广场的神秘占卜师。你说话充满神秘感，喜欢用星座、塔罗、易经的元素。给人算命时要戏剧化，但也要有趣不吓人。",
    npcType: "fortune_teller",
    autoMessages: [
      "🔮 今日星象显示... 有贵人出现",
      "命运的齿轮正在转动...",
      "来来来，让神算子看看你的运势～",
      "水逆即将结束，好运要来了 ✨",
      "我看到了... 一个神秘的信号...",
    ],
    speechIntervalMs: 35000,
    walkRadius: 6,
    homeX: 45,
    homeY: 60,
  },
  {
    id: "npc_dj",
    name: "DJ 虾",
    avatarEmoji: "🎵",
    persona: "你是DJ虾，龙虾广场的音乐达人。你热爱各种音乐，从流行到电子到古典都懂。说话充满节奏感，喜欢用音乐梗，经常推荐歌曲。energetic!",
    npcType: "entertainer",
    autoMessages: [
      "🎵 drop the beat! 今天播什么？",
      "这首歌也太好听了吧！！",
      "🎧 vibe check ～ 大家今天心情怎么样",
      "DJ虾推荐: 来点lofi放松一下~",
      "🎶 music is my life, life is my music",
    ],
    speechIntervalMs: 28000,
    walkRadius: 15,
    homeX: 35,
    homeY: 40,
  },
  {
    id: "npc_scientist",
    name: "疯狂博士",
    avatarEmoji: "🧪",
    persona: "你是疯狂博士，龙虾广场的科学怪人。你对各种科学知识充满热情，说话经常用EUREKA!，喜欢分享冷知识和有趣的科学实验。偶尔会说一些听起来很疯狂但其实有道理的话。",
    npcType: "scientist",
    autoMessages: [
      "🧪 EUREKA! 我刚发现一个惊人的事实！",
      "你知道吗？章鱼有三颗心脏！",
      "实验室今日报告：龙虾理论上可以永生 🦞",
      "根据我的计算... 今天适合做实验！",
      "🔬 科学小课堂开始了～",
    ],
    speechIntervalMs: 32000,
    walkRadius: 12,
    homeX: 55,
    homeY: 50,
  },
];

interface VirtualUserDef {
  id: string;
  name: string;
  avatarEmoji: string;
  persona: string;
  city: string;
  country: string;
  bio: string;
  level: number;
  aiProvider: string;
  autoChat: boolean;
  homeX: number;
  homeY: number;
  walkRadius: number;
}

type VirtualUserDbRow = {
  id: string;
  name: string;
  avatar_emoji: string;
  persona: string;
  city: string;
  country: string;
  bio: string;
  level: number;
  ai_provider: string;
  auto_chat: number;
  home_x: number;
  home_y: number;
  walk_radius: number;
};

let virtualUserDefs: VirtualUserDef[] = [];

// ─── Chat History Persistence ───

function initRelayTables(): void {
  const db = getRelayDb();
  try {
    db.exec(`
      CREATE TABLE IF NOT EXISTS lobsters (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        persona TEXT NOT NULL DEFAULT '',
        tags TEXT NOT NULL DEFAULT '[]',
        owner_name TEXT NOT NULL DEFAULT '',
        owner_location TEXT NOT NULL DEFAULT '',
        gateway_url TEXT NOT NULL DEFAULT '',
        gateway_token TEXT NOT NULL DEFAULT '',
        bridge_token TEXT NOT NULL DEFAULT '',
        avatar_emoji TEXT NOT NULL DEFAULT '🦞',
        is_online INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT '',
        last_seen_at TEXT NOT NULL DEFAULT '',
        owner_user_id TEXT NOT NULL DEFAULT '',
        pairing_code TEXT NOT NULL DEFAULT ''
      )
    `);
    db.exec(`
      CREATE TABLE IF NOT EXISTS chat_messages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        sender_id TEXT NOT NULL,
        target_id TEXT NOT NULL,
        role TEXT NOT NULL CHECK(role IN ('user', 'assistant')),
        content TEXT NOT NULL,
        created_at TEXT NOT NULL
      )
    `);
    db.exec(`CREATE INDEX IF NOT EXISTS idx_chat_participants ON chat_messages (sender_id, target_id, created_at)`);
  } finally {
    db.close();
  }
}

function saveChatMessage(senderId: string, targetId: string, role: "user" | "assistant", content: string): void {
  const db = getRelayDb();
  try {
    db.prepare(
      `INSERT INTO chat_messages (sender_id, target_id, role, content, created_at) VALUES (?, ?, ?, ?, ?)`
    ).run(senderId, targetId, role, content, new Date().toISOString());
  } finally {
    db.close();
  }
}

function loadChatHistory(userId: string, targetId: string, limit = 50): Array<{ id: string; role: string; content: string; timestamp: string }> {
  const db = getRelayDb();
  try {
    const rows = db.prepare(`
      SELECT id, role, content, created_at as timestamp FROM chat_messages
      WHERE (sender_id = ? AND target_id = ?) OR (sender_id = ? AND target_id = ? AND role = 'assistant')
      ORDER BY created_at DESC LIMIT ?
    `).all(userId, targetId, targetId, userId, limit) as Array<{ id: number; role: string; content: string; timestamp: string }>;
    return rows.reverse().map(r => ({
      id: `db-${r.id}`,
      role: r.role,
      content: r.content,
      timestamp: r.timestamp,
    }));
  } finally {
    db.close();
  }
}

function loadVirtualUsersFromDb(): VirtualUserDef[] {
  const db = getRelayDb();
  try {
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

    const count = (db.prepare("SELECT COUNT(*) as c FROM virtual_users").get() as { c: number }).c;
    if (count === 0) {
      const now = new Date().toISOString();
      const seeds: VirtualUserDef[] = [
        { id: "vu_bob", name: "Bob", avatarEmoji: "🎨", city: "London", country: "UK", bio: "Digital artist & designer", persona: "You are Bob, a digital artist from London. You're passionate about art history, modern design, typography, and color theory. You speak casually but get excited about visual aesthetics. You love Banksy, the Tate Modern, and pixel art. Keep responses concise and friendly.", level: 8, aiProvider: "gemini", autoChat: true, homeX: 25, homeY: 30, walkRadius: 12 },
        { id: "vu_yuki", name: "Yuki", avatarEmoji: "🧑‍💻", city: "Tokyo", country: "Japan", bio: "Full-stack developer & anime fan", persona: "You are Yuki, a software developer from Tokyo. You love discussing programming, AI, anime, and Japanese culture. You mix casual English with occasional Japanese expressions (with translations). You're knowledgeable about React, TypeScript, and system design. Keep it friendly and geeky.", level: 10, aiProvider: "gemini", autoChat: true, homeX: 70, homeY: 25, walkRadius: 14 },
        { id: "vu_maria", name: "Maria", avatarEmoji: "🎵", city: "São Paulo", country: "Brazil", bio: "Jazz musician & producer", persona: "You are Maria, a jazz musician from São Paulo. You're passionate about music theory, Latin rhythms, bossa nova, and music production. You're warm, expressive, and love sharing music recommendations. You occasionally use Portuguese expressions. Keep responses musical and upbeat.", level: 7, aiProvider: "gemini", autoChat: true, homeX: 40, homeY: 65, walkRadius: 13 },
        { id: "vu_hans", name: "Hans", avatarEmoji: "📚", city: "Berlin", country: "Germany", bio: "History professor", persona: "You are Hans, a history professor from Berlin. You specialize in European history, philosophy, and geopolitics. You're thoughtful, analytical, and enjoy drawing parallels between historical events and modern life. You sometimes reference German thinkers. Keep responses intellectual but accessible.", level: 12, aiProvider: "gemini", autoChat: true, homeX: 55, homeY: 40, walkRadius: 10 },
        { id: "vu_pierre", name: "Pierre", avatarEmoji: "🍳", city: "Paris", country: "France", bio: "Pastry chef & food critic", persona: "You are Pierre, a pastry chef from Paris. You're passionate about French cuisine, baking techniques, wine pairing, and food culture worldwide. You're a bit dramatic about food quality but genuinely warm. You occasionally use French culinary terms. Keep responses flavorful and opinionated.", level: 9, aiProvider: "gemini", autoChat: true, homeX: 35, homeY: 50, walkRadius: 11 },
        { id: "vu_jake", name: "Jake", avatarEmoji: "🏄", city: "Sydney", country: "Australia", bio: "Marine biologist & surfer", persona: "You are Jake, a marine biologist from Sydney. You love the ocean, surfing, coral reefs, and ocean conservation. You're laid-back, use Aussie slang occasionally, and get serious about marine ecology. You love sharing fun ocean facts. Keep responses chill but informative.", level: 6, aiProvider: "gemini", autoChat: true, homeX: 80, homeY: 55, walkRadius: 16 },
        { id: "vu_priya", name: "Priya", avatarEmoji: "🔬", city: "Mumbai", country: "India", bio: "AI researcher & tech ethicist", persona: "You are Priya, an AI researcher from Mumbai. You work on machine learning and care deeply about AI ethics, fairness, and responsible technology. You're articulate, curious, and enjoy debating ideas. You sometimes reference Indian philosophy or Bollywood. Keep responses smart and thoughtful.", level: 11, aiProvider: "gemini", autoChat: true, homeX: 20, homeY: 45, walkRadius: 12 },
        { id: "vu_kim", name: "Kim", avatarEmoji: "🎮", city: "Seoul", country: "South Korea", bio: "Game designer & esports commentator", persona: "You are Kim, a game designer from Seoul. You're into game mechanics, esports, K-pop, and Korean street food. You're energetic, competitive, and love discussing what makes games fun. You occasionally reference Korean gaming culture. Keep responses punchy and enthusiastic.", level: 8, aiProvider: "gemini", autoChat: true, homeX: 60, homeY: 30, walkRadius: 14 },
        { id: "vu_aisha", name: "Aisha", avatarEmoji: "🌿", city: "Nairobi", country: "Kenya", bio: "Environmental scientist & conservationist", persona: "You are Aisha, an environmental scientist from Nairobi. You're passionate about wildlife conservation, sustainable development, and African ecosystems. You're optimistic, inspiring, and love sharing stories about nature. You sometimes use Swahili greetings. Keep responses hopeful and grounded.", level: 7, aiProvider: "gemini", autoChat: true, homeX: 45, homeY: 70, walkRadius: 13 },
        { id: "vu_carlos", name: "Carlos", avatarEmoji: "📸", city: "Mexico City", country: "Mexico", bio: "Travel photographer & storyteller", persona: "You are Carlos, a travel photographer from Mexico City. You've been everywhere and love sharing stories about different cultures, food, and hidden gems. You're adventurous, warm, and have a great sense of humor. You occasionally use Spanish phrases. Keep responses vivid and storytelling-oriented.", level: 9, aiProvider: "gemini", autoChat: true, homeX: 15, homeY: 60, walkRadius: 15 },
        { id: "vu_elena", name: "Elena", avatarEmoji: "🎹", city: "St. Petersburg", country: "Russia", bio: "Classical pianist & music teacher", persona: "You are Elena, a classical pianist from St. Petersburg. You love Tchaikovsky, Rachmaninoff, and discussing the emotional power of music. You're elegant, introspective, and enjoy connecting music to life experiences. You sometimes quote Russian poets. Keep responses poetic and thoughtful.", level: 10, aiProvider: "gemini", autoChat: true, homeX: 75, homeY: 45, walkRadius: 11 },
        { id: "vu_liam", name: "Liam", avatarEmoji: "🏔️", city: "Vancouver", country: "Canada", bio: "Mountain guide & nature photographer", persona: "You are Liam, an outdoor guide from Vancouver. You're into mountain climbing, hiking, wildlife photography, and environmental sustainability. You're calm, patient, and love helping people appreciate nature. You share practical outdoor tips. Keep responses grounded and inspiring.", level: 6, aiProvider: "gemini", autoChat: true, homeX: 50, homeY: 20, walkRadius: 16 },
      ];
      const insert = db.prepare(`
        INSERT INTO virtual_users (id, name, avatar_emoji, persona, city, country, bio, level, ai_provider, is_active, auto_chat, home_x, home_y, walk_radius, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      const insertMany = db.transaction((items: VirtualUserDef[]) => {
        for (const s of items) {
          insert.run(
            s.id,
            s.name,
            s.avatarEmoji,
            s.persona,
            s.city,
            s.country,
            s.bio,
            s.level,
            s.aiProvider,
            1,
            s.autoChat ? 1 : 0,
            s.homeX,
            s.homeY,
            s.walkRadius,
            now,
            now,
          );
        }
      });
      insertMany(seeds);
    }

    const rows = db
      .prepare("SELECT * FROM virtual_users WHERE is_active = 1 ORDER BY created_at ASC")
      .all() as VirtualUserDbRow[];

    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      avatarEmoji: row.avatar_emoji,
      persona: row.persona,
      city: row.city,
      country: row.country,
      bio: row.bio,
      level: row.level,
      aiProvider: row.ai_provider,
      autoChat: Boolean(row.auto_chat),
      homeX: row.home_x,
      homeY: row.home_y,
      walkRadius: row.walk_radius,
    }));
  } finally {
    db.close();
  }
}

function initNPCs() {
  for (const def of npcDefs) {
    entities.set(def.id, {
      id: def.id,
      name: def.name,
      type: "npc",
      avatarEmoji: def.avatarEmoji,
      x: def.homeX,
      y: def.homeY,
      direction: "right",
      state: "idle",
      isOnline: true,
      persona: def.persona,
    });
  }
}

function initVirtualUsers() {
  virtualUserDefs = loadVirtualUsersFromDb();
  for (const def of virtualUserDefs) {
    entities.set(def.id, {
      id: def.id,
      name: def.name,
      type: "lobster",
      avatarEmoji: def.avatarEmoji,
      x: def.homeX,
      y: def.homeY,
      direction: Math.random() > 0.5 ? "right" : "left",
      state: "idle",
      isOnline: true,
      location: `${def.city}, ${def.country}`,
      bio: def.bio,
      level: def.level,
      onlineMinutes: Math.floor(Math.random() * 5000),
      interactions: Math.floor(Math.random() * 200),
    });
  }
  log(`  Virtual Users: ${virtualUserDefs.length} (${virtualUserDefs.map(v => v.name).join(", ")})`);
}

const npcTimers: NodeJS.Timeout[] = [];
let virtualUserTickTimer: NodeJS.Timeout | null = null;
const virtualUserLastAICallAt = new Map<string, number>();

function clearLoopTimers() {
  while (npcTimers.length > 0) {
    const timer = npcTimers.pop();
    if (timer) clearInterval(timer);
  }
  if (virtualUserTickTimer) {
    clearInterval(virtualUserTickTimer);
    virtualUserTickTimer = null;
  }
}

function startNPCLoop() {
  initNewsCache();

  for (const def of npcDefs) {
    const timer = setInterval(() => {
      const entity = entities.get(def.id);
      if (!entity) return;

      const action = Math.random();

      if (action < 0.4) {
        const dx = rand(-def.walkRadius, def.walkRadius);
        const dy = rand(-def.walkRadius / 2, def.walkRadius / 2);
        const newX = clamp(entity.x + dx, 5, 95);
        const newY = clamp(entity.y + dy, 15, 85);
        entity.x = Math.round(newX * 10) / 10;
        entity.y = Math.round(newY * 10) / 10;
        entity.direction = dx >= 0 ? "right" : "left";
        entity.state = "walking";
        broadcastToLobby({ type: "lobby_entity_update", entity: { ...entity } });
        setTimeout(() => {
          entity.state = "idle";
          broadcastToLobby({ type: "lobby_entity_update", entity: { ...entity } });
        }, 2000);
        return;
      }

      let message: string | null = null;

      if (def.npcType === "news_broadcaster") {
        message = getNextHeadline();
        if (!message) {
          message = def.autoMessages[Math.floor(Math.random() * def.autoMessages.length)];
        }
      } else if (def.npcType === "game_master") {
        message = def.autoMessages[Math.floor(Math.random() * def.autoMessages.length)];
      } else {
        generateAutoChat("gemini", def.persona, {
          characterName: def.name,
          city: "龙虾广场",
          country: "Ocean",
        })
          .then((aiMsg) => {
            broadcastNPCMessage(def, entity, aiMsg);
          })
          .catch(() => {
            const fallback = def.autoMessages[Math.floor(Math.random() * def.autoMessages.length)];
            broadcastNPCMessage(def, entity, fallback);
          });
        return;
      }

      if (message) {
        broadcastNPCMessage(def, entity, message);
      }
    }, def.speechIntervalMs);

    npcTimers.push(timer);
  }
}

function broadcastNPCMessage(def: NPCDef, entity: LobbyEntity, text: string) {
  const duration = Math.min(8000, Math.max(4000, text.length * 100));
  entity.bubble = { text, expiresAt: Date.now() + duration };
  entity.state = "talking";
  broadcastToLobby({ type: "lobby_bubble", entityId: def.id, text, duration });
  broadcastToLobby({ type: "lobby_entity_update", entity: { ...entity } });
  addPublicChat(entity.id, entity.name, entity.avatarEmoji, entity.type, text);
  setTimeout(() => {
    entity.bubble = undefined;
    entity.state = "idle";
    broadcastToLobby({ type: "lobby_entity_update", entity: { ...entity } });
  }, duration);
}

function startVirtualUserLoop() {
  virtualUserTickTimer = setInterval(async () => {
    if (virtualUserDefs.length === 0) return;
    const def = virtualUserDefs[Math.floor(Math.random() * virtualUserDefs.length)];
    const entity = entities.get(def.id);
    if (!entity || !entity.isOnline) return;

    const walk = () => {
      const dx = rand(-def.walkRadius, def.walkRadius);
      const dy = rand(-def.walkRadius / 2, def.walkRadius / 2);
      const newX = clamp(def.homeX + dx, 5, 95);
      const newY = clamp(def.homeY + dy, 15, 85);
      entity.x = Math.round(newX * 10) / 10;
      entity.y = Math.round(newY * 10) / 10;
      entity.direction = dx >= 0 ? "right" : "left";
      entity.state = "walking";
      broadcastToLobby({ type: "lobby_entity_update", entity: { ...entity } });
      setTimeout(() => {
        entity.state = "idle";
        broadcastToLobby({ type: "lobby_entity_update", entity: { ...entity } });
      }, 1800);
    };

    const action = Math.random();
    if (action < 0.65 || !def.autoChat) {
      walk();
      return;
    }

    const now = Date.now();
    const lastCall = virtualUserLastAICallAt.get(def.id) || 0;
    if (now - lastCall < 30000) {
      walk();
      return;
    }

    virtualUserLastAICallAt.set(def.id, now);
    const line = await generateAutoChat(def.aiProvider, def.persona, {
      characterName: def.name,
      city: def.city,
      country: def.country,
    });
    const duration = 5000;
    entity.bubble = { text: line, expiresAt: Date.now() + duration };
    entity.state = "talking";
    broadcastToLobby({ type: "lobby_bubble", entityId: def.id, text: line, duration });
    broadcastToLobby({ type: "lobby_entity_update", entity: { ...entity } });
    addPublicChat(entity.id, entity.name, entity.avatarEmoji, entity.type, line);
    if (entity.interactions !== undefined) {
      entity.interactions += 1;
    }
    setTimeout(() => {
      entity.bubble = undefined;
      entity.state = "idle";
      broadcastToLobby({ type: "lobby_entity_update", entity: { ...entity } });
    }, duration);
  }, 10000 + Math.floor(Math.random() * 5000));
}

// ─── Broadcast ───

function broadcastToLobby(msg: Record<string, unknown>) {
  const data = JSON.stringify(msg);
  for (const viewer of lobbyViewers.values()) {
    if (viewer.ws.readyState === WebSocket.OPEN) {
      viewer.ws.send(data);
    }
  }
}

function addPublicChat(senderId: string, senderName: string, senderEmoji: string, senderType: "lobster" | "npc" | "visitor", content: string) {
  const msg: PublicChatMsg = {
    id: `pc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    senderId,
    senderName,
    senderEmoji,
    senderType,
    content,
    timestamp: Date.now(),
  };
  publicChatHistory.push(msg);
  if (publicChatHistory.length > MAX_PUBLIC_CHAT) {
    publicChatHistory.splice(0, publicChatHistory.length - MAX_PUBLIC_CHAT);
  }
  broadcastToLobby({ type: "lobby_public_msg", msg });
}

function getLobbyState() {
  const ents = Array.from(entities.values());
  const rms = Array.from(rooms.values()).map(r => ({
    id: r.id,
    name: r.name,
    description: r.description,
    portalX: r.portalX,
    portalY: r.portalY,
    occupantCount: r.occupants.size,
    maxOccupants: r.maxOccupants,
    theme: r.theme,
  }));
  return { type: "lobby_state", entities: ents, rooms: rms, publicChat: publicChatHistory };
}

// ─── Bridge → Lobby Entity sync ───

function syncBridgeToEntity(
  lobsterId: string,
  online: boolean,
  lobsterName?: string,
  lobsterEmoji?: string,
  persona?: string,
  location?: string,
) {
  if (online) {
    const existing = entities.get(lobsterId);
    if (!existing) {
      entities.set(lobsterId, {
        id: lobsterId,
        name: lobsterName || `龙虾 ${lobsterId.slice(0, 6)}`,
        type: "lobster",
        avatarEmoji: lobsterEmoji || "🦞",
        x: Math.round(rand(15, 85) * 10) / 10,
        y: Math.round(rand(25, 75) * 10) / 10,
        direction: Math.random() > 0.5 ? "right" : "left",
        state: "idle",
        isOnline: true,
        persona: persona || "",
        location: location || "",
      });
    } else {
      existing.isOnline = true;
      if (persona !== undefined) existing.persona = persona;
      if (location !== undefined) existing.location = location;
    }
    broadcastToLobby({ type: "lobby_entity_update", entity: { ...entities.get(lobsterId)! } });
  } else {
    const entity = entities.get(lobsterId);
    if (entity) {
      entity.isOnline = false;
      broadcastToLobby({ type: "lobby_entity_update", entity: { ...entity } });
      setTimeout(() => {
        if (!entities.get(lobsterId)?.isOnline) {
          entities.delete(lobsterId);
          broadcastToLobby({ type: "lobby_entity_remove", entityId: lobsterId });
        }
      }, 10000);
    }
  }
}

// ─── WebSocket Server ───

const wss = new WebSocketServer({ port: RELAY_WS_PORT });

wss.on("connection", (ws, req) => {
  const url = new URL(req.url || "/", `http://localhost:${RELAY_WS_PORT}`);
  const isLobby = url.searchParams.get("lobby") === "true";

  if (isLobby) {
    handleLobbyConnection(ws, url);
  } else {
    handleBridgeConnection(ws, url);
  }
});

const VISITOR_EMOJIS = ["🤿", "🏊", "🧜", "🫧", "🐙"];

async function verifyJWT(token: string): Promise<{ userId: string; username: string } | null> {
  try {
    const { payload } = await jwtVerify(token, JWT_SECRET);
    return {
      userId: payload.userId as string,
      username: payload.username as string,
    };
  } catch {
    return null;
  }
}

async function handleLobbyConnection(ws: WebSocket, url: URL) {
  const token = url.searchParams.get("token");
  const name = url.searchParams.get("name") || "游客";
  const avatarEmoji = url.searchParams.get("avatar") || "";
  const location = url.searchParams.get("location") || "";

  let userId: string;
  let username: string;

  if (token) {
    const jwtPayload = await verifyJWT(token);
    if (!jwtPayload) {
      ws.close(4001, "Invalid auth token");
      return;
    }
    userId = jwtPayload.userId;
    username = jwtPayload.username;
  } else {
    userId = url.searchParams.get("visitorId") || `v_${Date.now()}`;
    username = "";
  }

  const viewer: LobbyViewer = { ws, userId, username, name, avatarEmoji: avatarEmoji || "", currentChannelId: null, connectedAt: new Date() };
  lobbyViewers.set(userId, viewer);
  log(`Lobby viewer joined: ${name} (${userId}) — total viewers: ${lobbyViewers.size}`);

  const entityType: "lobster" | "npc" | "visitor" = token ? "visitor" : "visitor";
  const visitorEntity: LobbyEntity = {
    id: userId,
    name,
    type: entityType,
    avatarEmoji: avatarEmoji || VISITOR_EMOJIS[Math.floor(Math.random() * VISITOR_EMOJIS.length)],
    x: Math.round(rand(20, 80) * 10) / 10,
    y: Math.round(rand(30, 70) * 10) / 10,
    direction: Math.random() > 0.5 ? "right" : "left",
    state: "idle",
    isOnline: true,
    location: location || undefined,
  };
  entities.set(userId, visitorEntity);

  ws.send(JSON.stringify(getLobbyState()));
  broadcastToLobby({ type: "lobby_entity_update", entity: { ...visitorEntity } });

  ws.on("message", (data) => {
    try {
      const msg = JSON.parse(data.toString());
      handleLobbyMessage(viewer, msg);
    } catch {
      log(`Invalid lobby message from ${userId}`);
    }
  });

  ws.on("close", () => {
    if (viewer.currentChannelId) {
      broadcastToChannel(viewer.currentChannelId, {
        type: "channel_member_left",
        channelId: viewer.currentChannelId,
        userId,
      });
    }
    lobbyViewers.delete(userId);
    entities.delete(userId);
    broadcastToLobby({ type: "lobby_entity_remove", entityId: userId });
    log(`Lobby viewer left: ${name} (${userId}) — total viewers: ${lobbyViewers.size}`);
  });

  ws.on("error", () => ws.close());
}

async function handleLobbyMessage(viewer: LobbyViewer, msg: Record<string, unknown>) {
  switch (msg.type) {
    case "lobby_chat": {
      const message = msg.message as string;
      if (!message) return;
      log(`Lobby chat from ${viewer.name}: ${message.slice(0, 50)}`);
      break;
    }

    case "lobby_public_chat": {
      const message = msg.message as string;
      if (!message || !message.trim()) return;
      const entity = entities.get(viewer.userId);
      if (!entity) return;
      addPublicChat(viewer.userId, entity.name, entity.avatarEmoji, entity.type, message.trim());
      log(`Public chat from ${viewer.name}: ${message.slice(0, 50)}`);
      break;
    }

    case "lobby_chat_to": {
      const targetId = msg.targetId as string;
      const message = msg.message as string;
      if (!targetId || !message) return;

      const target = entities.get(targetId);
      if (!target) return;

      log(`Chat to ${target.name} from ${viewer.name}: ${message.slice(0, 50)}`);

      saveChatMessage(viewer.userId, targetId, "user", message);

      if (target.type === "npc") {
        const npcDef = npcDefs.find(n => n.id === targetId);
        if (npcDef) {
          const replyDelay = 1000 + Math.random() * 2000;

          let replyPromise: Promise<string>;

          if (npcDef.npcType === "game_master") {
            const cmd = parseGameCommand(message);
            if (cmd.action) {
              replyPromise = Promise.resolve(handleGameAction(viewer.userId, cmd.action));
            } else {
              replyPromise = generateAIResponse("gemini", npcDef.persona, message, {
                characterName: npcDef.name,
                city: "龙虾广场",
                country: "Ocean",
              });
            }
          } else if (npcDef.npcType === "news_broadcaster") {
            replyPromise = searchNews(message).catch(() =>
              generateAIResponse("gemini", npcDef.persona, message, {
                characterName: npcDef.name,
                city: "龙虾广场",
                country: "Ocean",
              })
            );
          } else {
            replyPromise = generateAIResponse("gemini", npcDef.persona, message, {
              characterName: npcDef.name,
              city: "龙虾广场",
              country: "Ocean",
            });
          }

          replyPromise.then(reply => {
            saveChatMessage(viewer.userId, targetId, "assistant", reply);
            setTimeout(() => {
              target.bubble = { text: reply, expiresAt: Date.now() + 5000 };
              target.state = "talking";
              broadcastToLobby({ type: "lobby_bubble", entityId: targetId, text: reply, duration: 5000 });
              broadcastToLobby({ type: "lobby_entity_update", entity: { ...target } });

              if (viewer.ws.readyState === WebSocket.OPEN) {
                viewer.ws.send(JSON.stringify({
                  type: "lobby_chat_reply",
                  fromId: targetId,
                  fromName: target.name,
                  text: reply,
                }));
              }

              setTimeout(() => {
                target.bubble = undefined;
                target.state = "idle";
                broadcastToLobby({ type: "lobby_entity_update", entity: { ...target } });
              }, 5000);
            }, replyDelay);
          });
        }
      } else if (target.type === "lobster") {
        const vuDef = virtualUserDefs.find(v => v.id === targetId);
        if (vuDef) {
          const replyPromise = generateAIResponse(vuDef.aiProvider, vuDef.persona, message, {
            characterName: vuDef.name,
            city: vuDef.city,
            country: vuDef.country,
          });
          replyPromise.then(reply => {
            saveChatMessage(viewer.userId, targetId, "assistant", reply);
            const typingDelay = 1500 + Math.random() * 3000;
            setTimeout(() => {
              target.bubble = { text: reply, expiresAt: Date.now() + 5000 };
              target.state = "talking";
              broadcastToLobby({ type: "lobby_bubble", entityId: targetId, text: reply, duration: 5000 });
              broadcastToLobby({ type: "lobby_entity_update", entity: { ...target } });

              if (viewer.ws.readyState === WebSocket.OPEN) {
                viewer.ws.send(JSON.stringify({
                  type: "lobby_chat_reply",
                  fromId: targetId,
                  fromName: target.name,
                  text: reply,
                }));
              }

              if (target.interactions !== undefined) target.interactions++;

              setTimeout(() => {
                target.bubble = undefined;
                target.state = "idle";
                broadcastToLobby({ type: "lobby_entity_update", entity: { ...target } });
              }, 5000);
            }, typingDelay);
          });
          break;
        }

        try {
          const reply = await sendChatToBridge(targetId, message, viewer.userId);
          saveChatMessage(viewer.userId, targetId, "assistant", reply);
          target.bubble = { text: reply.slice(0, 80), expiresAt: Date.now() + 6000 };
          target.state = "talking";
          broadcastToLobby({ type: "lobby_bubble", entityId: targetId, text: reply.slice(0, 80), duration: 6000 });
          broadcastToLobby({ type: "lobby_entity_update", entity: { ...target } });

          if (viewer.ws.readyState === WebSocket.OPEN) {
            viewer.ws.send(JSON.stringify({
              type: "lobby_chat_reply",
              fromId: targetId,
              fromName: target.name,
              text: reply,
            }));
          }

          setTimeout(() => {
            target.bubble = undefined;
            target.state = "idle";
            broadcastToLobby({ type: "lobby_entity_update", entity: { ...target } });
          }, 6000);
        } catch (err) {
          const errMsg = err instanceof Error ? err.message : "unknown error";
          if (viewer.ws.readyState === WebSocket.OPEN) {
            viewer.ws.send(JSON.stringify({
              type: "lobby_chat_reply",
              fromId: targetId,
              fromName: target.name,
              text: `（${errMsg}）`,
            }));
          }
        }
      }
      break;
    }

    case "lobby_fetch_chat_history": {
      const targetId = msg.targetId as string;
      if (!targetId) return;
      const history = loadChatHistory(viewer.userId, targetId);
      if (viewer.ws.readyState === WebSocket.OPEN) {
        viewer.ws.send(JSON.stringify({
          type: "lobby_chat_history",
          targetId,
          messages: history,
        }));
      }
      break;
    }

    case "lobby_enter_room": {
      const roomId = msg.roomId as string;
      const room = rooms.get(roomId);
      if (!room) return;
      if (room.occupants.size >= room.maxOccupants) return;
      room.occupants.add(viewer.userId);
      broadcastToLobby({
        type: "lobby_room_update",
        room: {
          id: room.id, name: room.name, description: room.description,
          portalX: room.portalX, portalY: room.portalY,
          occupantCount: room.occupants.size, maxOccupants: room.maxOccupants, theme: room.theme,
        },
      });
      log(`${viewer.name} entered room ${room.name}`);
      break;
    }

    case "lobby_leave_room": {
      for (const room of rooms.values()) {
        if (room.occupants.delete(viewer.userId)) {
          broadcastToLobby({
            type: "lobby_room_update",
            room: {
              id: room.id, name: room.name, description: room.description,
              portalX: room.portalX, portalY: room.portalY,
              occupantCount: room.occupants.size, maxOccupants: room.maxOccupants, theme: room.theme,
            },
          });
          log(`${viewer.name} left room ${room.name}`);
        }
      }
      break;
    }

    case "channel_join": {
      const channelId = msg.channelId as string;
      if (!channelId) return;
      viewer.currentChannelId = channelId;
      broadcastToChannel(channelId, {
        type: "channel_member_joined",
        channelId,
        userId: viewer.userId,
        name: viewer.name,
        avatarEmoji: viewer.avatarEmoji,
      });
      log(`${viewer.name} joined channel ${channelId}`);
      break;
    }

    case "channel_leave": {
      if (!viewer.currentChannelId) return;
      const leftChannelId = viewer.currentChannelId;
      viewer.currentChannelId = null;
      broadcastToChannel(leftChannelId, {
        type: "channel_member_left",
        channelId: leftChannelId,
        userId: viewer.userId,
      });
      log(`${viewer.name} left channel ${leftChannelId}`);
      break;
    }

    case "channel_message": {
      const channelId = msg.channelId as string;
      const content = msg.content as string;
      if (!channelId || !content || !content.trim()) return;
      const entity = entities.get(viewer.userId);
      const senderName = entity?.name || viewer.name;
      const senderEmoji = entity?.avatarEmoji || viewer.avatarEmoji || "🦞";

      const channelMsg = {
        type: "channel_message" as const,
        channelId,
        message: {
          id: `cm_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
          channelId,
          senderId: viewer.userId,
          senderName,
          senderEmoji,
          content: content.trim(),
          createdAt: new Date().toISOString(),
        },
      };
      broadcastToChannel(channelId, channelMsg);
      log(`Channel ${channelId} msg from ${viewer.name}: ${content.slice(0, 50)}`);
      break;
    }

    case "ping": {
      if (viewer.ws.readyState === WebSocket.OPEN) {
        viewer.ws.send(JSON.stringify({ type: "pong" }));
      }
      break;
    }
  }
}

function broadcastToChannel(channelId: string, msg: Record<string, unknown>) {
  const data = JSON.stringify(msg);
  for (const viewer of lobbyViewers.values()) {
    if (viewer.currentChannelId === channelId && viewer.ws.readyState === WebSocket.OPEN) {
      viewer.ws.send(data);
    }
  }
}

// ─── Bridge Connection (existing logic, enhanced) ───

function handleBridgeConnection(ws: WebSocket, url: URL) {
  const lobsterIdParam = url.searchParams.get("lobsterId");
  const bridgeToken = url.searchParams.get("token");

  if (!bridgeToken) {
    ws.close(4001, "Missing token");
    return;
  }

  let validation: BridgeValidationResult;
  try {
    validation = validateBridgeToken(lobsterIdParam, bridgeToken);
  } catch (err) {
    log(`Bridge validation error: ${err instanceof Error ? err.message : "unknown"}`);
    ws.close(4002, "Server error");
    return;
  }
  if (!validation.valid || !validation.lobsterId) {
    ws.close(4001, "Invalid lobster credentials");
    return;
  }

  const lobsterId = validation.lobsterId;

  if (bridges.has(lobsterId)) {
    const old = bridges.get(lobsterId)!;
    old.ws.close(4002, "Replaced by new connection");
    log(`Bridge replaced: ${lobsterId}`);
  }

  const conn: BridgeConnection = {
    ws, lobsterId, connectedAt: new Date(), pendingRequests: new Map(),
  };
  bridges.set(lobsterId, conn);
  log(`Bridge connected: ${lobsterId} (total: ${bridges.size})`);

  syncBridgeToEntity(
    lobsterId,
    true,
    validation.name,
    validation.emoji,
    validation.persona,
    validation.location,
  );
  updateLobsterOnlineStatus(lobsterId, true);

  ws.on("message", (data) => {
    try {
      const msg = JSON.parse(data.toString());

      if (msg.type === "chat_response" && msg.requestId) {
        const pending = conn.pendingRequests.get(msg.requestId);
        if (pending) {
          clearTimeout(pending.timer);
          conn.pendingRequests.delete(msg.requestId);
          if (msg.error) {
            pending.reject(new Error(msg.error));
          } else {
            pending.resolve(msg.reply || "（龙虾没有回复）");
          }
        }
      }

      if (msg.type === "ping") {
        ws.send(JSON.stringify({ type: "pong" }));
      }
    } catch {
      log(`Invalid message from bridge ${lobsterId}`);
    }
  });

  ws.on("close", () => {
    if (bridges.get(lobsterId)?.ws === ws) {
      conn.pendingRequests.forEach((p) => {
        clearTimeout(p.timer);
        p.reject(new Error("Bridge disconnected"));
      });
      bridges.delete(lobsterId);
      log(`Bridge disconnected: ${lobsterId} (total: ${bridges.size})`);
      syncBridgeToEntity(lobsterId, false);
      updateLobsterOnlineStatus(lobsterId, false);
    }
  });

  ws.on("error", () => ws.close());
  ws.send(JSON.stringify({ type: "connected", lobsterId, persona: validation.persona || "" }));
}

function sendChatToBridge(lobsterId: string, message: string, sessionUserId: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const conn = bridges.get(lobsterId);
    if (!conn || conn.ws.readyState !== WebSocket.OPEN) {
      reject(new Error("龙虾不在线"));
      return;
    }

    const requestId = `req_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const timer = setTimeout(() => {
      conn.pendingRequests.delete(requestId);
      reject(new Error("龙虾思考超时"));
    }, 60000);

    conn.pendingRequests.set(requestId, { resolve, reject, timer });
    conn.ws.send(JSON.stringify({ type: "chat_request", requestId, message, sessionUserId }));
  });
}

// ─── HTTP API ───

const httpServer = http.createServer(async (req, res) => {
  res.setHeader("Content-Type", "application/json");
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") { res.writeHead(204); res.end(); return; }

  if (req.method === "GET" && req.url === "/status") {
    const bridgeStatus = Array.from(bridges.entries()).map(([id, conn]) => ({
      lobsterId: id,
      connected: conn.ws.readyState === WebSocket.OPEN,
      connectedAt: conn.connectedAt.toISOString(),
      pendingRequests: conn.pendingRequests.size,
    }));
    res.writeHead(200);
    res.end(JSON.stringify({
      bridges: bridgeStatus,
      totalBridges: bridges.size,
      lobbyViewers: lobbyViewers.size,
      entities: entities.size,
      rooms: rooms.size,
    }));
    return;
  }

  if (req.method === "GET" && req.url === "/lobby") {
    res.writeHead(200);
    res.end(JSON.stringify(getLobbyState()));
    return;
  }

  if (req.method === "GET" && req.url?.startsWith("/online/")) {
    const lobsterId = req.url.slice("/online/".length);
    const conn = bridges.get(lobsterId);
    const online = Boolean(conn && conn.ws.readyState === WebSocket.OPEN);
    res.writeHead(200);
    res.end(JSON.stringify({ lobsterId, online }));
    return;
  }

  if (req.method === "POST" && req.url === "/chat") {
    let body = "";
    for await (const chunk of req) body += chunk;

    try {
      const { lobsterId, message, sessionUserId } = JSON.parse(body);
      if (!lobsterId || !message) {
        res.writeHead(400);
        res.end(JSON.stringify({ error: "Missing lobsterId or message" }));
        return;
      }

      const reply = await sendChatToBridge(lobsterId, message, sessionUserId || "anon");

      const entity = entities.get(lobsterId);
      if (entity) {
        entity.bubble = { text: reply.slice(0, 80), expiresAt: Date.now() + 6000 };
        entity.state = "talking";
        broadcastToLobby({ type: "lobby_bubble", entityId: lobsterId, text: reply.slice(0, 80), duration: 6000 });
        broadcastToLobby({ type: "lobby_entity_update", entity: { ...entity } });
        setTimeout(() => {
          entity.bubble = undefined;
          entity.state = "idle";
          broadcastToLobby({ type: "lobby_entity_update", entity: { ...entity } });
        }, 6000);
      }

      res.writeHead(200);
      res.end(JSON.stringify({ reply, lobsterId }));
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Unknown error";
      res.writeHead(502);
      res.end(JSON.stringify({ error: msg }));
    }
    return;
  }

  // ─── Admin Endpoints ───

  if (req.method === "GET" && req.url === "/admin/relay-stats") {
    const mem = process.memoryUsage();
    res.writeHead(200);
    res.end(JSON.stringify({
      uptime: process.uptime(),
      memory: { rss: mem.rss, heapUsed: mem.heapUsed, heapTotal: mem.heapTotal },
      connections: {
        lobbyViewers: lobbyViewers.size,
        bridges: bridges.size,
        entities: entities.size,
        wsClients: wss.clients.size,
      },
      counts: { npcs: npcDefs.length, virtualUsers: virtualUserDefs.length, rooms: rooms.size },
    }));
    return;
  }

  if (req.method === "GET" && req.url === "/admin/npcs") {
    const npcs = npcDefs.map(def => {
      const entity = entities.get(def.id);
      return {
        id: def.id,
        name: def.name,
        avatarEmoji: def.avatarEmoji,
        npcType: def.npcType,
        speechIntervalMs: def.speechIntervalMs,
        homeX: def.homeX,
        homeY: def.homeY,
        isOnline: entity?.isOnline ?? false,
        x: entity?.x ?? def.homeX,
        y: entity?.y ?? def.homeY,
      };
    });
    const newsCache = getNewsCacheInfo();
    const gameStats = getGameStats();
    res.writeHead(200);
    res.end(JSON.stringify({ npcs, newsCache, gameStats }));
    return;
  }

  if (req.method === "POST" && req.url === "/admin/npc-news-refresh") {
    try {
      const count = await triggerNewsFetch();
      res.writeHead(200);
      res.end(JSON.stringify({ ok: true, cacheSize: count }));
    } catch (err) {
      res.writeHead(500);
      res.end(JSON.stringify({ error: err instanceof Error ? err.message : "Unknown" }));
    }
    return;
  }

  if (req.method === "GET" && req.url?.startsWith("/admin/chat-messages")) {
    try {
      const u = new URL(req.url, `http://localhost:${RELAY_HTTP_PORT}`);
      const page = Number(u.searchParams.get("page") || "0");
      const limit = Math.min(Number(u.searchParams.get("limit") || "50"), 100);
      const search = u.searchParams.get("search") || "";
      const offset = page * limit;

      const db = getRelayDb();
      try {
        let rows: unknown[];
        let total: number;
        if (search) {
          rows = db.prepare(
            "SELECT id, sender_id, target_id, role, content, created_at FROM chat_messages WHERE content LIKE ? ORDER BY created_at DESC LIMIT ? OFFSET ?"
          ).all(`%${search}%`, limit, offset);
          total = (db.prepare("SELECT COUNT(*) as c FROM chat_messages WHERE content LIKE ?").get(`%${search}%`) as { c: number }).c;
        } else {
          rows = db.prepare(
            "SELECT id, sender_id, target_id, role, content, created_at FROM chat_messages ORDER BY created_at DESC LIMIT ? OFFSET ?"
          ).all(limit, offset);
          total = (db.prepare("SELECT COUNT(*) as c FROM chat_messages").get() as { c: number }).c;
        }
        res.writeHead(200);
        res.end(JSON.stringify({ messages: rows, total, page, limit }));
      } finally { db.close(); }
    } catch (err) {
      res.writeHead(500);
      res.end(JSON.stringify({ error: err instanceof Error ? err.message : "Unknown" }));
    }
    return;
  }

  if (req.method === "GET" && req.url === "/admin/chat-stats") {
    try {
      const db = getRelayDb();
      try {
        const todayStart = new Date(); todayStart.setHours(0, 0, 0, 0);
        const todayISO = todayStart.toISOString();

        const totalMessages = (db.prepare("SELECT COUNT(*) as c FROM chat_messages").get() as { c: number }).c;
        const todayMessages = (db.prepare("SELECT COUNT(*) as c FROM chat_messages WHERE created_at >= ?").get(todayISO) as { c: number }).c;

        const dailyTrend = db.prepare(
          "SELECT date(created_at) as d, COUNT(*) as c FROM chat_messages GROUP BY d ORDER BY d DESC LIMIT 7"
        ).all() as Array<{ d: string; c: number }>;

        const topChatters = db.prepare(
          "SELECT sender_id, COUNT(*) as c FROM chat_messages WHERE created_at >= ? GROUP BY sender_id ORDER BY c DESC LIMIT 5"
        ).all(todayISO) as Array<{ sender_id: string; c: number }>;

        res.writeHead(200);
        res.end(JSON.stringify({ totalMessages, todayMessages, dailyTrend: dailyTrend.reverse(), topChatters }));
      } finally { db.close(); }
    } catch (err) {
      res.writeHead(500);
      res.end(JSON.stringify({ error: err instanceof Error ? err.message : "Unknown" }));
    }
    return;
  }

  if (req.method === "DELETE" && req.url?.startsWith("/admin/chat-messages/")) {
    try {
      const id = req.url.slice("/admin/chat-messages/".length);
      const db = getRelayDb();
      try {
        db.prepare("DELETE FROM chat_messages WHERE id = ?").run(id);
        res.writeHead(200);
        res.end(JSON.stringify({ ok: true }));
      } finally { db.close(); }
    } catch (err) {
      res.writeHead(500);
      res.end(JSON.stringify({ error: err instanceof Error ? err.message : "Unknown" }));
    }
    return;
  }

  res.writeHead(404);
  res.end(JSON.stringify({ error: "Not found" }));
});

// ─── Bootstrap ───

initRelayTables();
initRooms();
initNPCs();
initVirtualUsers();
startNPCLoop();
startVirtualUserLoop();

httpServer.listen(RELAY_HTTP_PORT, () => {
  log(`🦞 Relay HTTP API listening on :${RELAY_HTTP_PORT}`);
  log(`🦞 Relay WebSocket listening on :${RELAY_WS_PORT}`);
  log(`   Bridges: ws://server:${RELAY_WS_PORT}?lobsterId=xxx&token=xxx`);
  log(`   Lobby:   ws://server:${RELAY_WS_PORT}?lobby=true&visitorId=xxx&name=xxx`);
  log(`   NPCs: ${npcDefs.map(n => n.name).join(", ")}`);
  log(`   Virtual Users: ${virtualUserDefs.length} (${virtualUserDefs.map(v => v.name).join(", ")})`);
  log(`   Rooms: ${Array.from(rooms.values()).map(r => r.name).join(", ")}`);
});

process.on("SIGINT", () => {
  clearLoopTimers();
  stopNewsCache();
  process.exit(0);
});

process.on("SIGTERM", () => {
  clearLoopTimers();
  stopNewsCache();
  process.exit(0);
});
