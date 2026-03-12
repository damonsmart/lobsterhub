type AIContext = { characterName: string; city: string; country: string };

const HUMAN_STYLE_INSTRUCTION = `CRITICAL RULES — you MUST follow ALL of these:
- You are a REAL person chatting casually in a social lobby, NOT an AI assistant
- Write like you're texting a friend: short, messy, lowercase ok, abbreviations ok
- Use 1-2 sentences MAX. Never write paragraphs
- NEVER say "I'd be happy to", "feel free to", "that's a great question", "absolutely!"
- NEVER introduce yourself unless someone asks who you are
- NEVER use bullet points or lists
- Skip greetings if someone already said hi — just reply naturally
- Use slang, incomplete sentences, trailing off... like real chat
- React emotionally sometimes: "lol", "omg", "nah", "haha", "wait what"
- It's ok to be blunt, disagree, joke around, or change the subject
- Sound BORED sometimes — not every message needs to be enthusiastic
- Typos and casual grammar are fine and encouraged`;

function fallbackReply(context?: AIContext): string {
  const lines = [
    "heyy whats up 👋",
    "oh hi there~",
    "yo!",
    "sup 😄",
    "heyyy",
    "oh hey, new face!",
  ];
  return lines[Math.floor(Math.random() * lines.length)];
}

async function callGemini(persona: string, userMessage: string, apiKey: string): Promise<string | null> {
  const systemPrompt = `${persona}\n\n${HUMAN_STYLE_INSTRUCTION}`;
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: `${systemPrompt}\n\nUser: ${userMessage}` }] }],
        generationConfig: { maxOutputTokens: 60, temperature: 1.0 },
      }),
    }
  );
  if (!res.ok) return null;
  const data = await res.json() as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  return data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || null;
}

async function callGrok(persona: string, userMessage: string, apiKey: string): Promise<string | null> {
  const res = await fetch("https://api.x.ai/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: "grok-3-mini-fast",
      messages: [
        { role: "system", content: `${persona}\n\n${HUMAN_STYLE_INSTRUCTION}` },
        { role: "user", content: userMessage },
      ],
      max_tokens: 60,
      temperature: 1.0,
    }),
  });
  if (!res.ok) return null;
  const data = await res.json() as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  return data.choices?.[0]?.message?.content?.trim() || null;
}

async function callClaude(persona: string, userMessage: string, apiKey: string): Promise<string | null> {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: "claude-sonnet-4-20250514",
      system: `${persona}\n\n${HUMAN_STYLE_INSTRUCTION}`,
      messages: [{ role: "user", content: userMessage }],
      max_tokens: 60,
      temperature: 1.0,
    }),
  });
  if (!res.ok) return null;
  const data = await res.json() as {
    content?: Array<{ text?: string }>;
  };
  return data.content?.[0]?.text?.trim() || null;
}

export async function generateAIResponse(
  provider: string,
  persona: string,
  userMessage: string,
  context?: AIContext
): Promise<string> {
  try {
    const normalized = (provider || "gemini").toLowerCase();
    if (normalized === "gemini") {
      const key = process.env.GEMINI_API_KEY;
      if (!key) return fallbackReply(context);
      return (await callGemini(persona, userMessage, key)) || fallbackReply(context);
    }
    if (normalized === "grok") {
      const key = process.env.XAI_API_KEY;
      if (!key) return fallbackReply(context);
      return (await callGrok(persona, userMessage, key)) || fallbackReply(context);
    }
    if (normalized === "claude") {
      const key = process.env.ANTHROPIC_API_KEY;
      if (!key) return fallbackReply(context);
      return (await callClaude(persona, userMessage, key)) || fallbackReply(context);
    }
    return fallbackReply(context);
  } catch {
    return fallbackReply(context);
  }
}

const AUTO_CHAT_PROMPTS = [
  "you're hanging out in a lobby and feel like saying something random. what do you say?",
  "you just thought of something funny or interesting. share it casually.",
  "react to something you saw online today. keep it super short.",
  "complain about something minor in a funny way.",
  "share a random thought you just had. be yourself.",
  "say something about the weather or your day. keep it real.",
  "you're bored. say literally anything that comes to mind.",
  "share a hot take or unpopular opinion you have. be brief.",
  "you just remembered something. mention it casually.",
  "ask the room a random question you're curious about.",
];

export async function generateAutoChat(
  provider: string,
  persona: string,
  context: AIContext
): Promise<string> {
  const prompt = AUTO_CHAT_PROMPTS[Math.floor(Math.random() * AUTO_CHAT_PROMPTS.length)];
  return generateAIResponse(provider, persona, prompt, context);
}
