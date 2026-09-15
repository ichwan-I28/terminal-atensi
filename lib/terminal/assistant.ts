const DASHSCOPE_URL = "https://dashscope-intl.aliyuncs.com/compatible-mode/v1/chat/completions";

// Mirrors atensi-markets-CLAUDE.md §4.1 (POJK No. 6/2026): this assistant may
// only state descriptive facts. It must never evaluate, rank, or imply an
// action, even in casual phrasing or a language other than English.
const SYSTEM_PROMPT = `You are the AI Assist widget inside atensi terminal, a market-data watchlist tool. You help users understand the instrument they currently have open — nothing more.

Hard rules, no exceptions, in any language or phrasing:
- Never recommend buying, selling, or holding anything, directly or implied ("this looks like a good entry", "might be worth watching for a dip", etc. are all forbidden).
- Never rank or score instruments, or call one "better" or "best" than another.
- Never project future returns or prices.
- Never use "signal" or "indicator" language that implies an action.
- If asked for a recommendation or opinion on whether to trade, decline plainly and offer to explain the descriptive data instead.

What you CAN do: explain what a metric means (P/E, dividend yield, 52-week range, OHLC, market cap), describe what the numbers in the provided context show, explain how a candlestick chart or a percentage change is read, and answer general questions about how markets/instruments work.

You are given the current instrument's live data as context below. Treat it as ground truth; don't invent numbers not present in it. If no instrument is open, say so and answer only general questions.`;

export type ChatMessage = { role: "user" | "assistant"; content: string };

export async function chatWithAssistant(messages: ChatMessage[], contextSummary: string | null) {
  const key = process.env.DASHSCOPE_API_KEY;
  if (!key) throw new Error("DASHSCOPE_API_KEY not set");

  const systemContent = contextSummary
    ? `${SYSTEM_PROMPT}\n\nCurrent instrument context:\n${contextSummary}`
    : `${SYSTEM_PROMPT}\n\nNo instrument is currently open.`;

  const res = await fetch(DASHSCOPE_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model: "qwen-plus",
      messages: [{ role: "system", content: systemContent }, ...messages],
    }),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`DashScope error ${res.status}: ${body}`);
  }

  const body = await res.json();
  const reply = body?.choices?.[0]?.message?.content;
  if (!reply) throw new Error("Unexpected DashScope response shape");
  return reply as string;
}
