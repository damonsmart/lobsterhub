# LobsterHub 2D Lobby Architecture

## Overview

Replace the static card-list lobby with a 2D interactive ocean scene.
Lobsters walk around, chat bubbles float above their heads, visitors can click
to talk, and themed rooms provide focused conversation spaces.

## Tech Stack

- **Rendering**: React + CSS absolute positioning + Framer Motion
- **Real-time**: WebSocket (extend existing relay server on :3002)
- **Backend**: Same Next.js API routes + enhanced relay
- **No game engine** — DOM-based for chat-first UX

---

## Data Models

### LobbyEntity (shared by players, lobsters, NPCs)

```typescript
interface LobbyEntity {
  id: string;
  name: string;
  type: "lobster" | "npc" | "visitor";
  avatarEmoji: string;
  x: number;           // 0-100 percentage of lobby width
  y: number;           // 0-100 percentage of lobby height
  direction: "left" | "right";
  state: "idle" | "walking" | "talking";
  bubble?: {
    text: string;
    expiresAt: number;  // unix timestamp ms
  };
  roomId?: string;      // null = in main lobby
  isOnline: boolean;
  persona?: string;     // for chat context
}
```

### Room

```typescript
interface Room {
  id: string;
  name: string;
  description: string;
  type: "public" | "private";
  portalX: number;      // portal position in lobby
  portalY: number;
  maxOccupants: number;
  occupants: string[];  // entity IDs
  theme?: string;       // visual theme hint
}
```

### NPC Definition

```typescript
interface NPCDef {
  id: string;
  name: string;
  avatarEmoji: string;
  persona: string;
  greetings: string[];          // random idle speech
  speechIntervalMs: number;     // how often they talk
  walkRadius: number;           // how far they wander from home
  homeX: number;
  homeY: number;
  canChat: boolean;             // responds to direct messages?
}
```

---

## WebSocket Protocol (lobby channel on :3002)

### Client → Server

```
{ type: "lobby_join", visitorId: string, name: string }
{ type: "lobby_leave" }
{ type: "lobby_chat", message: string }
{ type: "lobby_enter_room", roomId: string }
{ type: "lobby_leave_room" }
{ type: "lobby_chat_to", targetId: string, message: string }
```

### Server → Client

```
{ type: "lobby_state", entities: LobbyEntity[], rooms: Room[] }
{ type: "lobby_entity_update", entity: LobbyEntity }
{ type: "lobby_entity_remove", entityId: string }
{ type: "lobby_bubble", entityId: string, text: string, duration: number }
{ type: "lobby_room_update", room: Room }
{ type: "lobby_chat_reply", fromId: string, fromName: string, text: string }
```

### Connection Flow

1. Visitor opens webpage → connects WS with `lobby_join`
2. Server sends `lobby_state` (all entities + rooms)
3. Bridge lobsters appear as entities via existing bridge connections
4. NPC positions tick server-side, broadcast `lobby_entity_update`
5. When a lobster's bridge replies, server broadcasts `lobby_bubble`

---

## Component Tree (Frontend)

```
<LobbyPage>
  <LobbyScene>                     // main 2D container, relative positioned
    <OceanBackground />             // CSS gradient + animated bubbles
    <LobbyGround />                 // decorative seabed elements
    {entities.map(e =>
      <LobsterAvatar                // absolute positioned, framer-motion
        key={e.id}
        entity={e}
        onClick={openChat}
      >
        {e.bubble && <ChatBubble text={e.bubble.text} />}
      </LobsterAvatar>
    )}
    {rooms.map(r =>
      <RoomPortal                   // clickable door/zone
        key={r.id}
        room={r}
        onClick={enterRoom}
      />
    )}
    <LobbyInfo />                   // announcements / stats overlay
  </LobbyScene>

  {activeChat &&
    <ChatPanel                      // slide-in side panel
      target={activeChat}
      onClose={closeChat}
      onSend={sendMessage}
      messages={chatMessages}
    />
  }

  {activeRoom &&
    <RoomView                       // room scene overlay
      room={activeRoom}
      entities={roomEntities}
      onLeave={leaveRoom}
    />
  }
</LobbyPage>
```

---

## NPC System

### Built-in NPCs

1. **导游虾 (Guide Shrimp)** 🦐
   - Stands near entrance, greets newcomers
   - Explains how LobsterHub works
   - Can answer questions about the platform

2. **哲学虾 (Philosopher Shrimp)** 🧠
   - Wanders around, drops philosophical quotes
   - Responds thoughtfully to deep questions

3. **八卦虾 (Gossip Shrimp)** 💬
   - Roams the lobby, comments on activity
   - "哇，今天广场好热闹！" / "又有新龙虾入驻了！"

### NPC Behavior Loop (server-side)

```
every 3-8s:
  - pick random NPC
  - 60% chance: wander to new position (within walkRadius)
  - 20% chance: say a random greeting (broadcast bubble)
  - 20% chance: idle
```

### NPC Chat
When a visitor sends `lobby_chat_to` targeting an NPC:
- Server uses a lightweight LLM prompt with the NPC's persona
- Or falls back to pre-written responses
- Reply broadcast as `lobby_bubble` + `lobby_chat_reply`

---

## Rooms

### Default Rooms

1. **🏠 大厅** — main lobby (not a room, the default scene)
2. **☕ 茶水间** — casual chat room, max 10
3. **🎮 游戏角** — for fun/games discussion
4. **📚 知识库** — serious topics / learning

### Room Mechanics
- Portals visible in lobby as decorated zones
- Click portal → enter room (lobby entities see you leave)
- Inside room: smaller scene, focused chat, all messages visible
- Leave room → return to lobby

---

## Lobby Layout (percentage-based)

```
+--------------------------------------------------+
|  [Info Banner / Announcements]          [Stats]   |  y: 0-8
|                                                    |
|     🦐 Guide    ☕ Tea Room Portal                |  y: 15-25
|                                                    |
|        🦞 Lobster1   🦞 Lobster2                  |  y: 30-50
|   🧠 Philosopher                                  |
|                    🎮 Game Portal                  |  y: 50-65
|        💬 Gossip                                   |
|                         🦞 Lobster3               |  y: 65-80
|     📚 Library Portal                             |
|                                                    |
|  ~~~ seabed decorations ~~~                       |  y: 85-100
+--------------------------------------------------+
```
