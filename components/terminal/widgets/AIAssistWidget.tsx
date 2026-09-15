"use client";

import { useEffect, useRef, useState } from "react";

type Market = "coingecko" | "finnhub";
type ChatMessage = { role: "user" | "assistant"; content: string };

type InstrumentDetail = {
  market: Market;
  symbol: string;
  ticker: string;
  currency: "IDR" | "USD";
  price: number;
  changePct: number | null;
  open: number | null;
  high: number | null;
  low: number | null;
  prevClose: number | null;
  week52High: number | null;
  week52Low: number | null;
  marketCap: number | null;
  peTTM: number | null;
  epsTTM: number | null;
  dividendYieldTTM: number | null;
};

function buildContextSummary(d: InstrumentDetail | null): string | null {
  if (!d) return null;
  const lines = [
    `Symbol: ${d.ticker} (${d.market})`,
    `Price: ${d.price} ${d.currency}${d.changePct !== null ? ` (${d.changePct.toFixed(2)}% today)` : ""}`,
  ];
  if (d.open !== null) lines.push(`Open: ${d.open}, High: ${d.high}, Low: ${d.low}, Prev close: ${d.prevClose}`);
  if (d.week52High !== null) lines.push(`52-week range: ${d.week52Low} - ${d.week52High}`);
  if (d.marketCap !== null) lines.push(`Market cap: ${d.marketCap}M USD`);
  if (d.peTTM !== null) lines.push(`P/E (ttm): ${d.peTTM}`);
  if (d.epsTTM !== null) lines.push(`EPS (ttm): ${d.epsTTM}`);
  if (d.dividendYieldTTM !== null) lines.push(`Dividend yield (ttm): ${d.dividendYieldTTM}%`);
  return lines.join("\n");
}

export function AIAssistWidget({ symbol, market }: { symbol: string | null; market: Market | null }) {
  const [detail, setDetail] = useState<InstrumentDetail | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!symbol || !market) {
      return;
    }
    let cancelled = false;
    fetch(`/api/instruments/detail?market=${market}&symbol=${symbol}`)
      .then((r) => r.json())
      .then((body) => {
        if (!cancelled) setDetail(body.detail ?? null);
      });
    return () => {
      cancelled = true;
    };
  }, [symbol, market]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [messages]);

  async function send() {
    const text = input.trim();
    if (!text || sending) return;
    const next = [...messages, { role: "user" as const, content: text }];
    setMessages(next);
    setInput("");
    setSending(true);
    try {
      const res = await fetch("/api/assistant/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next, contextSummary: buildContextSummary(detail) }),
      });
      const body = await res.json();
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: body.reply ?? `error: ${body.error ?? "unknown"}` },
      ]);
    } catch (err) {
      setMessages((prev) => [...prev, { role: "assistant", content: `error: ${String(err)}` }]);
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="flex h-full flex-col text-xs">
      <div className="border-b border-zinc-800 px-2 py-1.5 text-zinc-500">
        {symbol ? (
          <>
            context: <span className="text-zinc-300">{symbol.toUpperCase()}</span>{" "}
            {detail ? "" : "(loading...)"}
          </>
        ) : (
          "no instrument open — ask a general question, or open one in Quote/Chart"
        )}
      </div>

      <div ref={scrollRef} className="flex-1 space-y-2 overflow-y-auto p-2">
        {messages.length === 0 && (
          <p className="text-zinc-600">
            Ask about the symbol, the market, an indicator, or a headline. Descriptive answers only —
            no buy/sell opinions.
          </p>
        )}
        {messages.map((m, i) => (
          <div key={i} className={m.role === "user" ? "text-right" : "text-left"}>
            <span
              className={
                m.role === "user"
                  ? "inline-block max-w-[85%] whitespace-pre-wrap bg-zinc-800 px-2 py-1 text-zinc-100"
                  : "inline-block max-w-[85%] whitespace-pre-wrap bg-zinc-950 px-2 py-1 text-emerald-300"
              }
            >
              {m.content}
            </span>
          </div>
        ))}
        {sending && <p className="text-zinc-600">thinking...</p>}
      </div>

      <div className="flex gap-1 border-t border-zinc-800 p-2">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && send()}
          placeholder="ask about this instrument..."
          className="flex-1 border border-zinc-800 bg-zinc-950 px-2 py-1 text-zinc-100 placeholder:text-zinc-600 focus:border-emerald-600 focus:outline-none"
        />
        <button
          onClick={send}
          disabled={sending}
          className="border border-zinc-800 px-2 py-1 text-zinc-300 hover:border-emerald-600 hover:text-emerald-400 disabled:opacity-50"
        >
          send
        </button>
      </div>
    </div>
  );
}
