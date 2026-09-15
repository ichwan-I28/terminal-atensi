"use client";

import { useEffect, useMemo, useState } from "react";
import { SymbolSearch, type InstrumentResult } from "@/components/terminal/SymbolSearch";

type Market = "coingecko" | "finnhub";
type WatchItem = { market: Market; symbol: string; ticker: string; name: string; currency: "IDR" | "USD" };
type Quote = {
  market: Market;
  symbol: string;
  price: number;
  changePct: number | null;
  currency: "IDR" | "USD";
};

const STORAGE_KEY = "atensi-terminal-watchlist";
const REFRESH_MS = 20_000;

function formatPrice(price: number, currency: "IDR" | "USD") {
  if (currency === "IDR") return `Rp${Math.round(price).toLocaleString("id-ID")}`;
  return `$${price.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

const keyOf = (i: { market: string; symbol: string }) => `${i.market}:${i.symbol}`;

export function WatchlistWidget({ onOpenSymbol }: { onOpenSymbol?: (market: Market, symbol: string) => void }) {
  const [watchlist, setWatchlist] = useState<WatchItem[]>([]);
  const [quotes, setQuotes] = useState<Record<string, Quote>>({});

  useEffect(() => {
    // localStorage isn't available during SSR — this has to be an effect,
    // not a lazy useState initializer, or the client's first render (which
    // would read a populated list) would mismatch the server-rendered HTML.
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (raw) setWatchlist(JSON.parse(raw));
    } catch {
      // start empty
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(watchlist));
    } catch {
      // ignore
    }
  }, [watchlist]);

  useEffect(() => {
    async function refresh() {
      if (watchlist.length === 0) {
        setQuotes({});
        return;
      }
      const res = await fetch("/api/instruments/quotes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: watchlist.map((i) => ({ market: i.market, symbol: i.symbol })) }),
      });
      const body = await res.json();
      const map: Record<string, Quote> = {};
      for (const q of body.quotes as Quote[]) map[keyOf(q)] = q;
      setQuotes(map);
    }
    refresh();
    const id = setInterval(refresh, REFRESH_MS);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(watchlist)]);

  function addToWatchlist(r: InstrumentResult) {
    if (watchlist.some((w) => w.market === r.market && w.symbol === r.symbol)) return;
    setWatchlist((prev) => [
      ...prev,
      { market: r.market, symbol: r.symbol, ticker: r.ticker, name: r.name, currency: r.currency },
    ]);
  }

  function removeFromWatchlist(item: WatchItem) {
    setWatchlist((prev) => prev.filter((w) => !(w.market === item.market && w.symbol === item.symbol)));
  }

  const sorted = useMemo(
    () => [...watchlist].sort((a, b) => a.market.localeCompare(b.market) || a.symbol.localeCompare(b.symbol)),
    [watchlist]
  );

  return (
    <div className="flex h-full flex-col gap-2 p-2">
      <SymbolSearch onSelect={addToWatchlist} placeholder="add ticker..." />
      <div className="flex-1 space-y-1 overflow-y-auto">
        {sorted.length === 0 && (
          <p className="px-1 py-2 text-xs text-zinc-600">No instruments yet — search above to add.</p>
        )}
        {sorted.map((item) => {
          const q = quotes[keyOf(item)];
          const positive = (q?.changePct ?? 0) >= 0;
          return (
            <div
              key={keyOf(item)}
              className="group flex items-center justify-between border border-zinc-800 bg-zinc-950 px-2 py-1.5 text-xs"
            >
              <button
                onClick={() => onOpenSymbol?.(item.market, item.symbol)}
                className="text-left hover:text-emerald-400"
              >
                <div className="text-zinc-100">{item.ticker}</div>
                <div className="text-[10px] text-zinc-600">{item.market}</div>
              </button>
              <div className="flex items-center gap-3">
                {q ? (
                  <>
                    <span className="text-zinc-100">{formatPrice(q.price, q.currency)}</span>
                    <span className={positive ? "text-emerald-400" : "text-red-400"}>
                      {q.changePct !== null ? `${positive ? "+" : ""}${q.changePct.toFixed(2)}%` : "—"}
                    </span>
                  </>
                ) : (
                  <span className="text-zinc-600">...</span>
                )}
                <button
                  onClick={() => removeFromWatchlist(item)}
                  className="text-zinc-700 opacity-0 hover:text-red-400 group-hover:opacity-100"
                >
                  ✕
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
