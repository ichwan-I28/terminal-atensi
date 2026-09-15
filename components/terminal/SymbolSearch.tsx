"use client";

import { useEffect, useRef, useState } from "react";

export type InstrumentResult = {
  market: "coingecko" | "finnhub";
  /** API-routing key: a CoinGecko coin id for crypto, a ticker for finnhub. */
  symbol: string;
  /** Short display label ("BTC", "AAPL") — use this, never `symbol.toUpperCase()`. */
  ticker: string;
  name: string;
  currency: "IDR" | "USD";
};

export function SymbolSearch({
  placeholder = "search crypto (global) or US stocks (Finnhub)...",
  onSelect,
  autoFocus = false,
}: {
  placeholder?: string;
  onSelect: (r: InstrumentResult) => void;
  autoFocus?: boolean;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<InstrumentResult[]>([]);
  const [searching, setSearching] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (query.trim().length < 2) {
      return;
    }
    // Deliberately synchronous: shows "searching..." the instant a keystroke
    // queues a debounced lookup, not after the 300ms debounce elapses.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSearching(true);
    debounceRef.current = setTimeout(async () => {
      const res = await fetch(`/api/instruments/search?q=${encodeURIComponent(query.trim())}`);
      const body = await res.json();
      setResults(body.results ?? []);
      setSearching(false);
    }, 300);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [query]);

  return (
    <div className="relative">
      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder={placeholder}
        autoFocus={autoFocus}
        className="w-full border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-emerald-600 focus:outline-none"
      />
      {(searching || results.length > 0) && query.trim().length >= 2 && (
        <div className="absolute z-20 mt-1 w-full border border-zinc-800 bg-zinc-950 shadow-lg shadow-black/50">
          {searching && <div className="px-3 py-2 text-xs text-zinc-500">searching...</div>}
          {!searching && results.length === 0 && (
            <div className="px-3 py-2 text-xs text-zinc-500">no matches</div>
          )}
          {results.map((r) => (
            <button
              key={`${r.market}:${r.symbol}`}
              onClick={() => {
                onSelect(r);
                setQuery("");
                setResults([]);
              }}
              className="flex w-full items-center justify-between px-3 py-1.5 text-left text-xs hover:bg-zinc-900"
            >
              <span>
                <span className="text-zinc-100">{r.ticker}</span>{" "}
                <span className="text-zinc-500">{r.name}</span>
              </span>
              <span className="text-zinc-600">{r.market}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
