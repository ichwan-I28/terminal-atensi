"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import ReactGridLayout, { useContainerWidth, type Layout } from "react-grid-layout";
import { WatchlistWidget } from "@/components/terminal/widgets/WatchlistWidget";
import { QuoteWidget } from "@/components/terminal/widgets/QuoteWidget";
import { ChartWidget } from "@/components/terminal/widgets/ChartWidget";
import { AIAssistWidget } from "@/components/terminal/widgets/AIAssistWidget";
import { DerivativesWidget } from "@/components/terminal/widgets/DerivativesWidget";
import type { InstrumentResult } from "@/components/terminal/SymbolSearch";
import { Logotype } from "@/components/Logotype";

type WidgetType = "watchlist" | "quote" | "chart" | "assist" | "derivatives";
type WidgetInstance = { id: string; type: WidgetType };
type Market = "coingecko" | "finnhub";

const WIDGET_DEFS: Record<WidgetType, { label: string; w: number; h: number; minW: number; minH: number }> = {
  watchlist: { label: "Watchlist", w: 4, h: 9, minW: 3, minH: 5 },
  quote: { label: "Quote", w: 4, h: 9, minW: 3, minH: 6 },
  chart: { label: "Chart", w: 8, h: 10, minW: 4, minH: 6 },
  assist: { label: "AI Assist", w: 4, h: 9, minW: 3, minH: 6 },
  derivatives: { label: "Crypto Derivatives", w: 4, h: 8, minW: 4, minH: 5 },
};

const COMING_SOON: string[] = ["Screener", "News", "Heatmap", "Options", "Macro"];

const INSTANCES_KEY = "atensi-terminal-instances";
const LAYOUT_KEY = "atensi-terminal-grid-layout";

function defaultInstances(): WidgetInstance[] {
  return [
    { id: "watchlist-default", type: "watchlist" },
    { id: "quote-default", type: "quote" },
    { id: "chart-default", type: "chart" },
  ];
}

const GRID_COLS = 12;

function defaultLayout(instances: WidgetInstance[]): Layout {
  let x = 0;
  let y = 0;
  let rowMaxH = 0;
  return instances.map((inst) => {
    const def = WIDGET_DEFS[inst.type];
    // Wrap to a new row if this item doesn't fit what's left of the current
    // one — previously this only checked *after* placing, so a wide item
    // (e.g. Chart, w=8) placed after two w=4 items would overflow past
    // column 12 instead of wrapping.
    if (x + def.w > GRID_COLS) {
      x = 0;
      y += rowMaxH;
      rowMaxH = 0;
    }
    const item = { i: inst.id, x, y, w: def.w, h: def.h, minW: def.minW, minH: def.minH };
    x += def.w;
    rowMaxH = Math.max(rowMaxH, def.h);
    return item;
  });
}

type Symbol = { market: Market; symbol: string };

export function GridShell() {
  const { width, containerRef, mounted } = useContainerWidth();
  const [instances, setInstances] = useState<WidgetInstance[]>([]);
  const [layout, setLayout] = useState<Layout>([]);
  // Each Chart/Quote widget instance carries its own symbol — searching in
  // one no longer jumps every other Chart/Quote on the board to match.
  // `focusedWidgetId` tracks which Chart/Quote a Watchlist click (which has
  // no widget of its own to search "into") should target: whichever one you
  // last interacted with, or — before you've focused any — the first Quote
  // and first Chart, matching the old "click updates both" behaviour for the
  // common one-quote-one-chart layout.
  const [symbolByWidget, setSymbolByWidget] = useState<Record<string, Symbol | null>>({});
  const [focusedWidgetId, setFocusedWidgetId] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const nextInstanceId = useRef(0);

  useEffect(() => {
    // Same rationale as WatchlistWidget: localStorage read has to happen in
    // an effect, not a lazy initializer, to avoid an SSR/client hydration
    // mismatch (server always renders the empty/default state).
    try {
      const rawInstances = localStorage.getItem(INSTANCES_KEY);
      const rawLayout = localStorage.getItem(LAYOUT_KEY);
      const loadedInstances: WidgetInstance[] = rawInstances ? JSON.parse(rawInstances) : defaultInstances();
      const loadedLayout: Layout = rawLayout ? JSON.parse(rawLayout) : defaultLayout(loadedInstances);
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setInstances(loadedInstances);
      setLayout(loadedLayout);
    } catch {
      const inst = defaultInstances();
      setInstances(inst);
      setLayout(defaultLayout(inst));
    }
    // Seed the new-widget id counter here (effect, not render) so ids from a
    // fresh session don't collide with ones already persisted from before.
    nextInstanceId.current = Date.now();
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem(INSTANCES_KEY, JSON.stringify(instances));
  }, [instances, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem(LAYOUT_KEY, JSON.stringify(layout));
  }, [layout, hydrated]);

  function addWidget(type: WidgetType) {
    const def = WIDGET_DEFS[type];
    const id = `${type}-${nextInstanceId.current++}`;
    setInstances((prev) => [...prev, { id, type }]);
    setLayout((prev) => [...prev, { i: id, x: 0, y: Infinity, w: def.w, h: def.h, minW: def.minW, minH: def.minH }]);
  }

  function removeWidget(id: string) {
    setInstances((prev) => prev.filter((w) => w.id !== id));
    setLayout((prev) => prev.filter((l) => l.i !== id));
    setSymbolByWidget((prev) => {
      if (!(id in prev)) return prev;
      const rest = { ...prev };
      delete rest[id];
      return rest;
    });
    setFocusedWidgetId((prev) => (prev === id ? null : prev));
  }

  function resetLayout() {
    const inst = defaultInstances();
    setInstances(inst);
    setLayout(defaultLayout(inst));
    setSymbolByWidget({});
    setFocusedWidgetId(null);
  }

  // Searching directly inside a Chart/Quote widget sets only that instance's
  // symbol, and makes it the one Watchlist clicks target from now on.
  function handleWidgetSelect(id: string) {
    return (r: InstrumentResult) => {
      setSymbolByWidget((prev) => ({ ...prev, [id]: { market: r.market, symbol: r.symbol } }));
      setFocusedWidgetId(id);
    };
  }

  // Which Chart/Quote instance(s) a Watchlist row click (or the AI Assist
  // context) should follow: the last-focused Chart/Quote if there is one,
  // else the first Quote and first Chart — same pairing the old shared-
  // symbol version always updated together.
  function resolveTargetIds(): string[] {
    const focused = instances.find(
      (i) => i.id === focusedWidgetId && (i.type === "chart" || i.type === "quote")
    );
    if (focused) return [focused.id];
    const firstQuote = instances.find((i) => i.type === "quote");
    const firstChart = instances.find((i) => i.type === "chart");
    return [firstQuote?.id, firstChart?.id].filter((x): x is string => Boolean(x));
  }

  function handleWatchlistOpen(market: Market, symbol: string) {
    const targetIds = resolveTargetIds();
    setSymbolByWidget((prev) => {
      const next = { ...prev };
      for (const id of targetIds) next[id] = { market, symbol };
      return next;
    });
  }

  function primarySymbol(): Symbol | null {
    const [firstTarget] = resolveTargetIds();
    return firstTarget ? symbolByWidget[firstTarget] ?? null : null;
  }

  return (
    // h-screen would run exactly one viewport tall starting from y=0, but
    // the construction banner above it (app/layout.tsx) takes var(--at-
    // banner-h) of real space first — without this, that much of the
    // bottom of the terminal would sit below the fold on load.
    <div className="flex h-[calc(100vh-var(--at-banner-h))] flex-col bg-black font-mono text-zinc-100">
      <header className="flex items-center justify-between border-b border-zinc-800 px-4 py-2 text-xs">
        <div className="flex items-center gap-4">
          {/* Absolute, not "/" — this app no longer lives under
              atensi.markets/terminal, it's its own deploy at
              terminal.atensi.markets. A relative "/" would just reload
              the terminal itself. */}
          <a href="https://atensi.markets" className="text-zinc-500 hover:text-emerald-400" title="Back to atensi.markets">
            ← home
          </a>
          <span className="text-zinc-800">|</span>
          <span className="flex items-center gap-2">
            <Logotype className="h-4 w-auto" />
            <span className="tracking-widest text-emerald-400">terminal</span>
          </span>
          <span className="text-zinc-700">watchlist only — no ownership implied</span>
        </div>
        <div className="flex items-center gap-4">
          <button onClick={resetLayout} className="text-zinc-600 hover:text-zinc-300">
            reset layout
          </button>
          <Link href="/diagnostics" className="text-zinc-600 hover:text-zinc-300">
            data source status →
          </Link>
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        <aside className="w-44 shrink-0 border-r border-zinc-800 p-3 text-xs">
          <div className="mb-2 text-[10px] uppercase tracking-widest text-zinc-600">Add widget</div>
          <div className="flex flex-col gap-1">
            {(Object.keys(WIDGET_DEFS) as WidgetType[]).map((type) => (
              <button
                key={type}
                onClick={() => addWidget(type)}
                className="border border-zinc-800 px-2 py-1.5 text-left text-zinc-300 hover:border-emerald-600 hover:text-emerald-400"
              >
                + {WIDGET_DEFS[type].label}
              </button>
            ))}
          </div>
          <div className="mt-4 mb-2 text-[10px] uppercase tracking-widest text-zinc-700">Coming later</div>
          <div className="flex flex-col gap-1">
            {COMING_SOON.map((label) => (
              <div key={label} className="px-2 py-1.5 text-zinc-700">
                {label}
              </div>
            ))}
          </div>
        </aside>

        <main ref={containerRef} className="min-w-0 flex-1 overflow-y-auto p-2">
          {mounted && (
            <ReactGridLayout
              layout={layout}
              width={width}
              gridConfig={{ cols: 12, rowHeight: 28, margin: [8, 8] }}
              dragConfig={{ handle: ".widget-drag-handle" }}
              onLayoutChange={(l) => setLayout(l)}
            >
              {instances.map((inst) => {
                const followable = inst.type === "chart" || inst.type === "quote";
                const isFocused = followable && inst.id === focusedWidgetId;
                const widgetSymbol = symbolByWidget[inst.id] ?? null;
                return (
                  <div
                    key={inst.id}
                    // Only Chart/Quote widgets are focus targets for Watchlist
                    // clicks, so only their border reacts — otherwise clicking
                    // around a Watchlist/Assist/Derivatives panel would look
                    // like it's "selected" without meaning anything.
                    className={`flex flex-col border bg-zinc-950 ${
                      isFocused ? "border-emerald-600" : "border-zinc-800"
                    }`}
                    onPointerDownCapture={() => followable && setFocusedWidgetId(inst.id)}
                  >
                    <div className="widget-drag-handle flex cursor-move items-center justify-between border-b border-zinc-800 px-2 py-1 text-[10px] uppercase tracking-wider text-zinc-500">
                      <span className="flex items-center gap-1.5">
                        {WIDGET_DEFS[inst.type].label}
                        {isFocused && (
                          <span className="text-emerald-400" title="Watchlist clicks update this widget">
                            ●
                          </span>
                        )}
                      </span>
                      <button
                        onClick={() => removeWidget(inst.id)}
                        className="cursor-pointer text-zinc-700 hover:text-red-400"
                      >
                        ✕
                      </button>
                    </div>
                    <div className="min-h-0 flex-1 overflow-hidden">
                      {inst.type === "watchlist" && <WatchlistWidget onOpenSymbol={handleWatchlistOpen} />}
                      {inst.type === "quote" && (
                        <QuoteWidget
                          market={widgetSymbol?.market ?? null}
                          symbol={widgetSymbol?.symbol ?? null}
                          onSelect={handleWidgetSelect(inst.id)}
                        />
                      )}
                      {inst.type === "chart" && (
                        <ChartWidget
                          market={widgetSymbol?.market ?? null}
                          symbol={widgetSymbol?.symbol ?? null}
                          onSelect={handleWidgetSelect(inst.id)}
                        />
                      )}
                      {inst.type === "assist" && (
                        <AIAssistWidget
                          market={primarySymbol()?.market ?? null}
                          symbol={primarySymbol()?.symbol ?? null}
                        />
                      )}
                      {inst.type === "derivatives" && <DerivativesWidget />}
                    </div>
                  </div>
                );
              })}
            </ReactGridLayout>
          )}
        </main>
      </div>
    </div>
  );
}
