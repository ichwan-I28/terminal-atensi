"use client";

import { useEffect, useState } from "react";
import { SymbolSearch, type InstrumentResult } from "@/components/terminal/SymbolSearch";

type Market = "coingecko" | "finnhub";

type InstrumentDetail = {
  market: Market;
  symbol: string;
  ticker: string;
  currency: "IDR" | "USD";
  price: number;
  changeAbs: number | null;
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

function fmt(v: number | null, currency: "IDR" | "USD", opts: { compact?: boolean } = {}) {
  if (v === null || Number.isNaN(v)) return "—";
  if (currency === "IDR") return `Rp${Math.round(v).toLocaleString("id-ID")}`;
  if (opts.compact) {
    if (v >= 1e12) return `$${(v / 1e12).toFixed(2)}T`;
    if (v >= 1e9) return `$${(v / 1e9).toFixed(2)}B`;
    if (v >= 1e6) return `$${(v / 1e6).toFixed(2)}M`;
  }
  return `$${v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function QuoteWidget({
  symbol,
  market,
  onSelect,
}: {
  symbol: string | null;
  market: Market | null;
  onSelect: (r: InstrumentResult) => void;
}) {
  const [detail, setDetail] = useState<InstrumentDetail | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!symbol || !market) {
      return;
    }
    let cancelled = false;
    // Deliberately synchronous: shows "loading..." immediately when the
    // symbol changes, not only once the fetch resolves.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true);
    fetch(`/api/instruments/detail?market=${market}&symbol=${symbol}`)
      .then((r) => r.json())
      .then((body) => {
        if (!cancelled) setDetail(body.detail ?? null);
      })
      .finally(() => !cancelled && setLoading(false));
    const id = setInterval(() => {
      fetch(`/api/instruments/detail?market=${market}&symbol=${symbol}`)
        .then((r) => r.json())
        .then((body) => !cancelled && setDetail(body.detail ?? null));
    }, 20_000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [symbol, market]);

  const positive = (detail?.changePct ?? 0) >= 0;

  return (
    <div className="flex h-full flex-col gap-3 p-2 text-xs">
      <SymbolSearch onSelect={onSelect} placeholder="quote symbol..." />

      {!symbol && <p className="px-1 text-zinc-600">Search a symbol, or click a watchlist row.</p>}
      {symbol && loading && !detail && <p className="px-1 text-zinc-600">loading...</p>}

      {symbol && detail && (
        <div className="space-y-3">
          <div>
            <div className="text-sm text-zinc-400">
              {detail.ticker} <span className="text-zinc-600">{detail.market}</span>
            </div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-2xl text-zinc-100">{fmt(detail.price, detail.currency)}</span>
              <span className={positive ? "text-emerald-400" : "text-red-400"}>
                {detail.changeAbs !== null && `${positive ? "+" : ""}${detail.changeAbs.toFixed(2)}`}{" "}
                {detail.changePct !== null && `(${positive ? "+" : ""}${detail.changePct.toFixed(2)}%)`}
              </span>
            </div>
          </div>

          <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 border-t border-zinc-800 pt-2">
            <Field label="Open" value={fmt(detail.open, detail.currency)} />
            <Field label="High" value={fmt(detail.high, detail.currency)} />
            <Field label="Low" value={fmt(detail.low, detail.currency)} />
            <Field label="Prev Close" value={fmt(detail.prevClose, detail.currency)} />
            <Field label="52W High" value={fmt(detail.week52High, detail.currency)} />
            <Field label="52W Low" value={fmt(detail.week52Low, detail.currency)} />
            <Field label="Mkt Cap" value={fmt(detail.marketCap ? detail.marketCap * 1e6 : null, detail.currency, { compact: true })} />
            <Field label="P/E (ttm)" value={detail.peTTM ? detail.peTTM.toFixed(2) : "—"} />
            <Field label="EPS (ttm)" value={detail.epsTTM ? detail.epsTTM.toFixed(2) : "—"} />
            <Field label="Div Yield" value={detail.dividendYieldTTM ? `${detail.dividendYieldTTM.toFixed(2)}%` : "—"} />
          </dl>
        </div>
      )}
    </div>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-zinc-600">{label}</dt>
      <dd className="text-zinc-200">{value}</dd>
    </div>
  );
}
