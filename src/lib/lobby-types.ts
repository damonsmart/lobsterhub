export interface LobbyEntity {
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

export interface Room {
  id: string;
  name: string;
  description: string;
  portalX: number;
  portalY: number;
  occupantCount: number;
  maxOccupants: number;
  theme?: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
}

export interface PublicChatMsg {
  id: string;
  senderId: string;
  senderName: string;
  senderEmoji: string;
  senderType: "lobster" | "npc" | "visitor";
  content: string;
  timestamp: number;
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

export type LobbyServerMsg =
  | { type: "lobby_state"; entities: LobbyEntity[]; rooms: Room[]; publicChat: PublicChatMsg[] }
  | { type: "lobby_entity_update"; entity: LobbyEntity }
  | { type: "lobby_entity_remove"; entityId: string }
  | { type: "lobby_bubble"; entityId: string; text: string; duration: number }
  | { type: "lobby_room_update"; room: Room }
  | { type: "lobby_chat_reply"; fromId: string; fromName: string; text: string }
  | { type: "lobby_chat_history"; targetId: string; messages: Array<{ id: string; role: string; content: string; timestamp: string }> }
  | { type: "lobby_public_msg"; msg: PublicChatMsg }
  | { type: "channel_message"; channelId: string; message: ChannelMessage }
  | { type: "channel_member_joined"; channelId: string; userId: string; name: string; avatarEmoji: string }
  | { type: "channel_member_left"; channelId: string; userId: string };

export type LobbyClientMsg =
  | { type: "lobby_join"; visitorId: string; name: string }
  | { type: "lobby_chat"; message: string }
  | { type: "lobby_public_chat"; message: string }
  | { type: "lobby_enter_room"; roomId: string }
  | { type: "lobby_leave_room" }
  | { type: "lobby_chat_to"; targetId: string; message: string }
  | { type: "lobby_fetch_chat_history"; targetId: string }
  | { type: "channel_join"; channelId: string }
  | { type: "channel_leave" }
  | { type: "channel_message"; channelId: string; content: string };
