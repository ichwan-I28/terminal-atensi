"use client";

import { useEffect, useState } from "react";

type DerivativeRow = {
  symbol: string;
  base: string;
  fundingRatePct: number | null;
  openInterest: number | null;
  longPct: number | null;
  shortPct: number | null;
};

const REFRESH_MS = 20_000;

function fmtOi(v: number | null) {
  if (v === null) return "—";
  if (v >= 1e6) return `${(v / 1e6).toFixed(2)}M`;
  if (v >= 1e3) return `${(v / 1e3).toFixed(2)}K`;
  return v.toFixed(2);
}

export function DerivativesWidget() {
  const [rows, setRows] = useState<DerivativeRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function refresh() {
      const res = await fetch("/api/derivatives");
      const body = await res.json();
      setRows(body.rows ?? []);
      setLoading(false);
    }
    refresh();
    const id = setInterval(refresh, REFRESH_MS);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="flex h-full flex-col text-xs">
      <div className="border-b border-zinc-800 px-2 py-1.5 text-zinc-500">
        Binance perpetuals — open interest in base asset units. Not portfolio data.
      </div>

      <div className="flex-1 overflow-y-auto p-2">
        {loading && rows.length === 0 && <p className="px-1 text-zinc-600">loading...</p>}
        {rows.length > 0 && (
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-b border-zinc-800 text-left text-zinc-600">
                <th className="py-1 font-normal">Asset</th>
                <th className="py-1 text-right font-normal">Funding</th>
                <th className="py-1 text-right font-normal">Open Int.</th>
                <th className="py-1 text-right font-normal">Long/Short</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const fundingPositive = (r.fundingRatePct ?? 0) >= 0;
                return (
                  <tr key={r.symbol} className="border-b border-zinc-900">
                    <td className="py-1.5 text-zinc-100">{r.base}</td>
                    <td className={`py-1.5 text-right ${fundingPositive ? "text-emerald-400" : "text-red-400"}`}>
                      {r.fundingRatePct !== null ? `${r.fundingRatePct.toFixed(4)}%` : "—"}
                    </td>
                    <td className="py-1.5 text-right text-zinc-300">{fmtOi(r.openInterest)}</td>
                    <td className="py-1.5 text-right text-zinc-500">
                      {r.longPct !== null && r.shortPct !== null ? (
                        <>
                          <span className="text-emerald-400">{r.longPct.toFixed(0)}%</span>
                          {" / "}
                          <span className="text-red-400">{r.shortPct.toFixed(0)}%</span>
                        </>
                      ) : (
                        "—"
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
