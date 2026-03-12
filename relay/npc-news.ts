const GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent";
const FETCH_INTERVAL_MS = 60_000;
const MAX_CACHE_SIZE = 15;

interface NewsHeadline {
  text: string;
  fetchedAt: number;
}

type GeminiPart = { text?: string };
type GeminiCandidate = {
  content?: { parts?: GeminiPart[] };
};
type GeminiResponse = {
  candidates?: GeminiCandidate[];
};

let headlineCache: NewsHeadline[] = [];
let headlineCursor = 0;
let newsTimer: NodeJS.Timeout | null = null;

function extractGeminiText(data: GeminiResponse): string | null {
  const parts = data.candidates?.[0]?.content?.parts;
  if (!Array.isArray(parts)) return null;

  for (const part of parts) {
    if (typeof part.text === "string" && part.text.trim()) {
      return part.text.trim();
    }
  }
  return null;
}

function normalizeHeadline(line: string): string {
  return line
    .trim()
    .replace(/^[\-•*]+\s*/, "")
    .replace(/^\d+[.)、]\s*/, "")
    .replace(/\*\*/g, "")
    .trim();
}

function splitHeadlines(text: string): string[] {
  return text
    .split(/\r?\n+/)
    .map(normalizeHeadline)
    .filter((line) => line.length > 0)
    .slice(0, 5);
}

async function callGeminiNews(userPrompt: string): Promise<string[]> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not set");
  }

  const response = await fetch(`${GEMINI_URL}?key=${apiKey}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [
        {
          role: "user",
          parts: [
            {
              text: `你是一个八卦新闻播报员，用中英双语播报。风格：夸张、吸睛、像微博热搜标题。每条新闻用1-2句话，要有emoji。给我3-5条最新热门新闻。\n\n${userPrompt}`,
            },
          ],
        },
      ],
      tools: [{ google_search: {} }],
      generationConfig: {
        temperature: 0.9,
        maxOutputTokens: 512,
      },
    }),
  });

  if (!response.ok) {
    throw new Error(`Gemini search failed: ${response.status}`);
  }

  const data = (await response.json()) as GeminiResponse;
  const text = extractGeminiText(data);
  if (!text) return [];
  return splitHeadlines(text);
}

async function fetchAndCacheHeadlines() {
  try {
    const headlines = await callGeminiNews("今天有什么大新闻？搜索一下最新的热门事件");
    if (headlines.length === 0) return;

    const now = Date.now();
    for (const text of headlines) {
      headlineCache.push({ text, fetchedAt: now });
    }

    if (headlineCache.length > MAX_CACHE_SIZE) {
      headlineCache = headlineCache.slice(headlineCache.length - MAX_CACHE_SIZE);
    }
    if (headlineCursor >= headlineCache.length) {
      headlineCursor = 0;
    }

    console.log(`[NPC-News] Fetched ${headlines.length} headlines via Gemini Search`);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.warn(`[NPC-News] Fetch skipped: ${message}`);
  }
}

export function initNewsCache(): void {
  if (newsTimer) return;
  void fetchAndCacheHeadlines();
  newsTimer = setInterval(() => {
    void fetchAndCacheHeadlines();
  }, FETCH_INTERVAL_MS);
}

export function stopNewsCache(): void {
  if (!newsTimer) return;
  clearInterval(newsTimer);
  newsTimer = null;
}

export function getNextHeadline(): string | null {
  if (headlineCache.length === 0) return null;
  const headline = headlineCache[headlineCursor % headlineCache.length];
  headlineCursor = (headlineCursor + 1) % headlineCache.length;
  return headline.text;
}

export async function searchNews(query: string): Promise<string> {
  const topic = query.trim() || "今天最热门的突发新闻";
  const lines = await callGeminiNews(`请搜索"${topic}"相关的最新动态，给我1-2条最值得聊的新闻。`);
  if (lines.length === 0) {
    return "📰 今天新闻源有点安静，稍后我再帮你追一波最新消息！";
  }
  return lines[0];
}

// ─── Admin helpers ───

export function getNewsCacheInfo(): {
  cacheSize: number;
  cursor: number;
  headlines: Array<{ text: string; fetchedAt: number }>;
  isRunning: boolean;
  fetchIntervalMs: number;
} {
  return {
    cacheSize: headlineCache.length,
    cursor: headlineCursor,
    headlines: [...headlineCache],
    isRunning: newsTimer !== null,
    fetchIntervalMs: FETCH_INTERVAL_MS,
  };
}

export async function triggerNewsFetch(): Promise<number> {
  await fetchAndCacheHeadlines();
  return headlineCache.length;
}
