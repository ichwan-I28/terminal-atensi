"use client";

import { useEffect, useRef, useState } from "react";
import { createChart, CandlestickSeries, type IChartApi, type ISeriesApi, type UTCTimestamp } from "lightweight-charts";
import { SymbolSearch, type InstrumentResult } from "@/components/terminal/SymbolSearch";

type Market = "coingecko" | "finnhub";

const RANGES = ["1M", "3M", "6M", "1Y", "MAX"] as const;

export function ChartWidget({
  symbol,
  market,
  onSelect,
}: {
  symbol: string | null;
  market: Market | null;
  onSelect: (r: InstrumentResult) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const seriesRef = useRef<ISeriesApi<"Candlestick"> | null>(null);
  const [range, setRange] = useState<(typeof RANGES)[number]>("6M");
  const [loading, setLoading] = useState(false);
  const [empty, setEmpty] = useState(false);

  // create chart once
  useEffect(() => {
    if (!containerRef.current) return;
    const chart = createChart(containerRef.current, {
      layout: { background: { color: "#09090b" }, textColor: "#a1a1aa" },
      grid: {
        vertLines: { color: "#18181b" },
        horzLines: { color: "#18181b" },
      },
      timeScale: { borderColor: "#27272a" },
      rightPriceScale: { borderColor: "#27272a" },
      autoSize: true,
    });
    const series = chart.addSeries(CandlestickSeries, {
      upColor: "#34d399",
      downColor: "#f87171",
      borderVisible: false,
      wickUpColor: "#34d399",
      wickDownColor: "#f87171",
    });
    chartRef.current = chart;
    seriesRef.current = series;
    return () => {
      chart.remove();
      chartRef.current = null;
      seriesRef.current = null;
    };
  }, []);

  // load data whenever symbol/market/range changes
  useEffect(() => {
    if (!symbol || !market || !seriesRef.current) return;
    setLoading(true);
    setEmpty(false);
    fetch(`/api/instruments/history?market=${market}&symbol=${symbol}&range=${range}`)
      .then((r) => r.json())
      .then((body) => {
        const candles = body.candles ?? [];
        if (candles.length === 0) {
          setEmpty(true);
          seriesRef.current?.setData([]);
          return;
        }
        seriesRef.current?.setData(
          candles.map((c: { time: number; open: number; high: number; low: number; close: number }) => ({
            time: c.time as UTCTimestamp,
            open: c.open,
            high: c.high,
            low: c.low,
            close: c.close,
          }))
        );
        chartRef.current?.timeScale().fitContent();
      })
      .finally(() => setLoading(false));
  }, [symbol, market, range]);

  return (
    <div className="flex h-full flex-col gap-2 p-2">
      <div className="flex items-center gap-2">
        <div className="w-56">
          <SymbolSearch onSelect={onSelect} placeholder="chart symbol..." />
        </div>
        <div className="flex gap-1">
          {RANGES.map((r) => (
            <button
              key={r}
              onClick={() => setRange(r)}
              className={`border px-2 py-1 text-[10px] ${
                r === range
                  ? "border-emerald-600 text-emerald-400"
                  : "border-zinc-800 text-zinc-500 hover:border-zinc-700"
              }`}
            >
              {r}
            </button>
          ))}
        </div>
        {loading && <span className="text-[10px] text-zinc-600">loading...</span>}
      </div>
      <div className="relative min-h-0 flex-1">
        {!symbol && (
          <div className="absolute inset-0 flex items-center justify-center text-xs text-zinc-600">
            Search a symbol, or click a watchlist row.
          </div>
        )}
        {symbol && empty && !loading && (
          <div className="absolute inset-0 flex items-center justify-center text-xs text-zinc-600">
            No historical data for this symbol.
          </div>
        )}
        <div ref={containerRef} className="h-full w-full" />
      </div>
    </div>
  );
}
