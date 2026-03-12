export interface Lobster {
  id: string;
  name: string;
  persona: string;
  tags: string[];
  ownerName: string;
  ownerLocation: string;
  gatewayUrl: string;
  gatewayToken: string;
  bridgeToken: string;
  avatarEmoji: string;
  isOnline: boolean;
  createdAt: string;
  lastSeenAt: string;
  ownerUserId: string;
  pairingCode: string;
}

export interface LobsterPublic {
  id: string;
  name: string;
  persona: string;
  tags: string[];
  ownerName: string;
  ownerLocation: string;
  avatarEmoji: string;
  isOnline: boolean;
  createdAt: string;
  lastSeenAt: string;
}

export interface LobsterRegistered extends LobsterPublic {
  bridgeToken: string;
  bridgeCommand: string;
}

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  timestamp: string;
}

export interface RegisterLobsterInput {
  name: string;
  persona: string;
  tags: string[];
  ownerName: string;
  ownerLocation: string;
  avatarEmoji: string;
  ownerUserId?: string;
}

export interface ChatRequest {
  lobsterId: string;
  message: string;
  sessionUserId?: string;
}

export interface ChatResponse {
  reply: string;
  lobsterId: string;
}
