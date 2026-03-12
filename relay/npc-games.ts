export interface Card {
  suit: string;
  rank: string;
  value: number;
}

export interface BlackjackGame {
  userId: string;
  playerHand: Card[];
  dealerHand: Card[];
  deck: Card[];
  state: "waiting" | "playing" | "player_bust" | "dealer_bust" | "player_win" | "dealer_win" | "push";
  bet: number;
}

type GameAction = "new_game" | "hit" | "stand" | "status" | "help";

const games = new Map<string, BlackjackGame>();

const SUITS = ["♠", "♥", "♦", "♣"];
const RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];

function cardValue(rank: string): number {
  if (rank === "A") return 11;
  if (["J", "Q", "K"].includes(rank)) return 10;
  return Number(rank);
}

function buildDeck(): Card[] {
  const deck: Card[] = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push({ suit, rank, value: cardValue(rank) });
    }
  }
  return deck;
}

function shuffleDeck(cards: Card[]): Card[] {
  const deck = [...cards];
  for (let i = deck.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function drawCard(game: BlackjackGame): Card {
  const card = game.deck.pop();
  if (!card) {
    game.deck = shuffleDeck(buildDeck());
    return game.deck.pop() as Card;
  }
  return card;
}

function handValue(hand: Card[]): number {
  let total = hand.reduce((sum, c) => sum + c.value, 0);
  let aces = hand.filter((c) => c.rank === "A").length;
  while (total > 21 && aces > 0) {
    total -= 10;
    aces -= 1;
  }
  return total;
}

function formatHand(hand: Card[]): string {
  return hand.map((c) => `${c.suit}${c.rank}`).join(" ");
}

function settleDealer(game: BlackjackGame) {
  while (handValue(game.dealerHand) < 17) {
    game.dealerHand.push(drawCard(game));
  }

  const player = handValue(game.playerHand);
  const dealer = handValue(game.dealerHand);

  if (dealer > 21) {
    game.state = "dealer_bust";
    return;
  }
  if (player > dealer) {
    game.state = "player_win";
    return;
  }
  if (player < dealer) {
    game.state = "dealer_win";
    return;
  }
  game.state = "push";
}

function resultLine(game: BlackjackGame): string {
  switch (game.state) {
    case "player_bust":
      return "爆了！超过21点，庄家拿下这局 😵";
    case "dealer_bust":
      return "庄家爆牌！你稳稳拿下，赌侠就是你 🏆";
    case "player_win":
      return "你赢了！这手牌太秀了 🔥";
    case "dealer_win":
      return "庄家更大一点点，这局先让他赢 😏";
    case "push":
      return "平局！棋逢对手，再来一把？🤝";
    default:
      return "";
  }
}

function renderPlayingBoard(game: BlackjackGame, hideDealerSecond: boolean): string {
  const playerTotal = handValue(game.playerHand);
  const dealerCards = hideDealerSecond
    ? `${formatHand([game.dealerHand[0]])} 🂠`
    : `${formatHand(game.dealerHand)} = ${handValue(game.dealerHand)}`;

  return [
    "🎰 新游戏开始！",
    "",
    `你的手牌: ${formatHand(game.playerHand)} = ${playerTotal}`,
    `庄家: ${dealerCards}`,
  ].join("\n");
}

function startNewGame(userId: string): string {
  const game: BlackjackGame = {
    userId,
    playerHand: [],
    dealerHand: [],
    deck: shuffleDeck(buildDeck()),
    state: "playing",
    bet: 100,
  };

  game.playerHand.push(drawCard(game));
  game.dealerHand.push(drawCard(game));
  game.playerHand.push(drawCard(game));
  game.dealerHand.push(drawCard(game));

  games.set(userId, game);

  const player = handValue(game.playerHand);
  const dealer = handValue(game.dealerHand);

  if (player === 21 || dealer === 21) {
    if (player === 21 && dealer === 21) {
      game.state = "push";
    } else if (player === 21) {
      game.state = "player_win";
    } else {
      game.state = "dealer_win";
    }

    return [
      "🎰 新游戏开始！",
      "",
      `你的手牌: ${formatHand(game.playerHand)} = ${player}`,
      `庄家手牌: ${formatHand(game.dealerHand)} = ${dealer}`,
      "",
      game.state === "player_win" ? "天哪！Blackjack！你赢了！🎉" : resultLine(game),
    ].join("\n");
  }

  return `${renderPlayingBoard(game, true)}\n\n输入 hit/要牌 或 stand/停。`;
}

function handleHit(game: BlackjackGame): string {
  game.playerHand.push(drawCard(game));
  const player = handValue(game.playerHand);
  if (player > 21) {
    game.state = "player_bust";
    return [
      "🃏 要牌成功！",
      `你的手牌: ${formatHand(game.playerHand)} = ${player}`,
      `庄家手牌: ${formatHand(game.dealerHand)} = ${handValue(game.dealerHand)}`,
      resultLine(game),
    ].join("\n");
  }

  return [
    "🃏 再来一张！",
    `你的手牌: ${formatHand(game.playerHand)} = ${player}`,
    `庄家: ${formatHand([game.dealerHand[0]])} 🂠`,
    "继续吗？输入 hit/要牌 或 stand/停。",
  ].join("\n");
}

function handleStand(game: BlackjackGame): string {
  settleDealer(game);
  return [
    "✋ 你选择停牌。庄家开始操作...",
    `你的手牌: ${formatHand(game.playerHand)} = ${handValue(game.playerHand)}`,
    `庄家手牌: ${formatHand(game.dealerHand)} = ${handValue(game.dealerHand)}`,
    resultLine(game),
  ].join("\n");
}

function helpText(): string {
  return [
    "🎲 21点指令：",
    "- 发牌: play / deal / new game / 发牌 / 21点",
    "- 要牌: hit / 要牌 / 再来",
    "- 停牌: stand / 停 / 不要了",
    "- 状态: status / 状态",
  ].join("\n");
}

export function parseGameCommand(message: string): { action: GameAction | null } {
  const text = (message || "").trim().toLowerCase();
  if (!text) return { action: null };

  if (["help", "帮助", "玩法"].some((k) => text.includes(k))) return { action: "help" };
  if (["status", "状态", "当前牌"].some((k) => text.includes(k))) return { action: "status" };
  if (["new game", "play blackjack", "blackjack", "deal", "play", "发牌", "新游戏", "21点"].some((k) => text.includes(k))) {
    return { action: "new_game" };
  }
  if (["hit", "要牌", "再来", "加牌"].some((k) => text.includes(k))) return { action: "hit" };
  if (["stand", "停", "不要", "不要了"].some((k) => text.includes(k))) return { action: "stand" };
  return { action: null };
}

export function getActiveGame(userId: string): BlackjackGame | undefined {
  return games.get(userId);
}

let totalGames = 0;
let playerWins = 0;
let dealerWins = 0;
let pushes = 0;

function trackResult(state: BlackjackGame["state"]) {
  totalGames++;
  if (state === "player_win" || state === "dealer_bust") playerWins++;
  else if (state === "dealer_win" || state === "player_bust") dealerWins++;
  else if (state === "push") pushes++;
}

export function handleGameAction(userId: string, action: string): string {
  if (action === "help") return helpText();

  if (action === "new_game") {
    const result = startNewGame(userId);
    const game = games.get(userId);
    if (game && game.state !== "playing") trackResult(game.state);
    return result;
  }

  const game = games.get(userId);
  if (!game) {
    return "还没有开局哦，先输入 play / 发牌 / 21点。";
  }

  if (action === "status") {
    if (game.state === "playing") {
      return `${renderPlayingBoard(game, true)}\n\n轮到你：hit/要牌 或 stand/停。`;
    }
    return [
      "📊 上一局结果：",
      `你的手牌: ${formatHand(game.playerHand)} = ${handValue(game.playerHand)}`,
      `庄家手牌: ${formatHand(game.dealerHand)} = ${handValue(game.dealerHand)}`,
      resultLine(game),
      "想继续就输入 play / 发牌。",
    ].join("\n");
  }

  if (game.state !== "playing") {
    return `这局已经结束：${resultLine(game)}\n输入 play / 发牌 开新局。`;
  }

  if (action === "hit") {
    const result = handleHit(game);
    if (game.state !== "playing") trackResult(game.state);
    return result;
  }

  if (action === "stand") {
    const result = handleStand(game);
    trackResult(game.state);
    return result;
  }

  return helpText();
}

export function getGameStats(): {
  activeGames: number;
  totalGames: number;
  playerWins: number;
  dealerWins: number;
  pushes: number;
  playerWinRate: number;
} {
  return {
    activeGames: Array.from(games.values()).filter(g => g.state === "playing").length,
    totalGames,
    playerWins,
    dealerWins,
    pushes,
    playerWinRate: totalGames > 0 ? Math.round((playerWins / totalGames) * 100) : 0,
  };
}
