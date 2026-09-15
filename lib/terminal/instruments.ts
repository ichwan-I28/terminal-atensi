export type Market = "coingecko" | "finnhub";

export type InstrumentResult = {
  market: Market;
  /** API-routing key: a CoinGecko coin id ("bitcoin") for crypto, a ticker ("AAPL") for finnhub. */
  symbol: string;
  /** Short display label: "BTC", "AAPL" — never show `symbol` raw for crypto, it's an id, not a ticker. */
  ticker: string;
  name: string;
  currency: "IDR" | "USD";
};

export type Quote = {
  market: Market;
  symbol: string;
  price: number;
  changePct: number | null;
  currency: "IDR" | "USD";
  asOf: string;
};

/**
 * Global crypto data via CoinGecko, not Indodax — deliberately not tied to
 * any specific exchange, so nothing in the terminal implies an affiliation
 * with one. Everything is USD-denominated (CoinGecko's own default), not
 * converted from IDR.
 *
 * CoinGecko's free tier is rate-limited (a shared IP pool, roughly
 * 10-30 calls/min in practice) and this terminal polls quotes every 20s
 * per open Watchlist/Quote widget — quoteCoingecko() caches the raw
 * response for QUOTE_CACHE_MS to keep that from adding up across widgets
 * polling the same symbols. If this starts 429ing under real usage, a paid
 * CoinGecko key (Pro API, different host) is the fix, not more caching.
 */
export async function searchCoingecko(query: string): Promise<InstrumentResult[]> {
  const res = await fetch(`https://api.coingecko.com/api/v3/search?query=${encodeURIComponent(query)}`, {
    cache: "no-store",
  });
  if (!res.ok) return [];
  const body = await res.json();
  const coins: Array<{ id: string; symbol: string; name: string }> = body?.coins ?? [];
  return coins
    .slice(0, 8)
    .map((c) => ({
      market: "coingecko" as const,
      symbol: c.id,
      ticker: c.symbol.toUpperCase(),
      name: c.name,
      currency: "USD" as const,
    }));
}

export async function searchFinnhub(query: string): Promise<InstrumentResult[]> {
  const key = process.env.FINNHUB_API_KEY;
  if (!key) return [];
  const res = await fetch(
    `https://finnhub.io/api/v1/search?q=${encodeURIComponent(query)}&token=${key}`,
    { cache: "no-store" }
  );
  if (!res.ok) return [];
  const body = await res.json();
  const items: Array<{ symbol: string; description: string; type: string }> = body?.result ?? [];
  return items
    .filter((i) => i.type === "Common Stock" && !i.symbol.includes("."))
    .slice(0, 8)
    .map((i) => ({
      market: "finnhub" as const,
      symbol: i.symbol,
      ticker: i.symbol,
      name: i.description,
      currency: "USD" as const,
    }));
}

const QUOTE_CACHE_MS = 15_000;
const quoteCache = new Map<string, { at: number; data: Record<string, { usd: number; usd_24h_change?: number }> }>();

export async function quoteCoingecko(ids: string[]): Promise<Quote[]> {
  if (ids.length === 0) return [];
  const key = [...new Set(ids)].sort().join(",");
  const cached = quoteCache.get(key);

  let data: Record<string, { usd: number; usd_24h_change?: number }>;
  if (cached && Date.now() - cached.at < QUOTE_CACHE_MS) {
    data = cached.data;
  } else {
    const res = await fetch(
      `https://api.coingecko.com/api/v3/simple/price?ids=${encodeURIComponent(key)}&vs_currencies=usd&include_24hr_change=true`,
      { cache: "no-store" }
    );
    if (!res.ok) return [];
    data = await res.json();
    quoteCache.set(key, { at: Date.now(), data });
  }

  const now = new Date().toISOString();
  return ids
    .map((id): Quote | null => {
      const d = data[id];
      if (!d || typeof d.usd !== "number") return null;
      return { market: "coingecko", symbol: id, price: d.usd, changePct: d.usd_24h_change ?? null, currency: "USD", asOf: now };
    })
    .filter((q): q is Quote => q !== null);
}

export type InstrumentDetail = {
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

export async function detailCoingecko(id: string): Promise<InstrumentDetail | null> {
  const res = await fetch(
    `https://api.coingecko.com/api/v3/coins/${id}?localization=false&tickers=false&market_data=true&community_data=false&developer_data=false&sparkline=false`,
    { cache: "no-store" }
  );
  if (!res.ok) return null;
  const body = await res.json();
  const m = body?.market_data;
  const price = m?.current_price?.usd;
  if (typeof price !== "number") return null;

  const changeAbs: number | null = typeof m.price_change_24h === "number" ? m.price_change_24h : null;
  return {
    market: "coingecko",
    symbol: id,
    ticker: typeof body.symbol === "string" ? body.symbol.toUpperCase() : id.toUpperCase(),
    currency: "USD",
    price,
    changeAbs,
    changePct: typeof m.price_change_percentage_24h === "number" ? m.price_change_percentage_24h : null,
    // No real daily "open" from this endpoint — approximated the same way
    // as prevClose below, not left null like Indodax's detail did.
    open: null,
    high: m?.high_24h?.usd ?? null,
    low: m?.low_24h?.usd ?? null,
    prevClose: changeAbs !== null ? price - changeAbs : null,
    // CoinGecko's coin detail has no 52-week range field — same gap Indodax
    // had, not a regression.
    week52High: null,
    week52Low: null,
    // marketCap is in millions here to match Finnhub's profile2 convention
    // (QuoteWidget's compact formatter assumes millions for both markets).
    marketCap: typeof m?.market_cap?.usd === "number" ? m.market_cap.usd / 1e6 : null,
    peTTM: null,
    epsTTM: null,
    dividendYieldTTM: null,
  };
}

export async function detailFinnhub(symbol: string): Promise<InstrumentDetail | null> {
  const key = process.env.FINNHUB_API_KEY;
  if (!key) return null;
  const [quoteRes, metricRes, profileRes] = await Promise.all([
    fetch(`https://finnhub.io/api/v1/quote?symbol=${symbol}&token=${key}`, { cache: "no-store" }),
    fetch(`https://finnhub.io/api/v1/stock/metric?symbol=${symbol}&metric=all&token=${key}`, {
      cache: "no-store",
    }),
    fetch(`https://finnhub.io/api/v1/stock/profile2?symbol=${symbol}&token=${key}`, { cache: "no-store" }),
  ]);
  const quote = await quoteRes.json();
  if (!quote?.c) return null;
  const metric = (await metricRes.json())?.metric ?? {};
  const profile = await profileRes.json();

  return {
    market: "finnhub",
    symbol,
    ticker: symbol,
    currency: "USD",
    price: quote.c,
    changeAbs: quote.d ?? null,
    changePct: quote.dp ?? null,
    open: quote.o ?? null,
    high: quote.h ?? null,
    low: quote.l ?? null,
    prevClose: quote.pc ?? null,
    week52High: metric["52WeekHigh"] ?? null,
    week52Low: metric["52WeekLow"] ?? null,
    marketCap: profile?.marketCapitalization ?? null,
    peTTM: metric.peTTM ?? null,
    epsTTM: metric.epsTTM ?? null,
    dividendYieldTTM: metric.currentDividendYieldTTM ?? null,
  };
}

export type Candle = { time: number; open: number; high: number; low: number; close: number };

const RANGE_TO_YAHOO: Record<string, string> = {
  "1M": "1mo",
  "3M": "3mo",
  "6M": "6mo",
  "1Y": "1y",
  MAX: "max",
};

export async function historyFinnhub(symbol: string, range: string): Promise<Candle[]> {
  const yahooRange = RANGE_TO_YAHOO[range] ?? "6mo";
  const res = await fetch(
    `https://query1.finance.yahoo.com/v8/finance/chart/${symbol}?range=${yahooRange}&interval=1d`,
    { headers: { "User-Agent": "Mozilla/5.0" }, cache: "no-store" }
  );
  if (!res.ok) return [];
  const body = await res.json();
  const result = body?.chart?.result?.[0];
  if (!result) return [];
  const timestamps: number[] = result.timestamp ?? [];
  const q = result.indicators?.quote?.[0] ?? {};
  const candles: Candle[] = [];
  for (let i = 0; i < timestamps.length; i++) {
    if (q.open?.[i] == null || q.close?.[i] == null) continue;
    candles.push({
      time: timestamps[i],
      open: q.open[i],
      high: q.high[i],
      low: q.low[i],
      close: q.close[i],
    });
  }
  return candles;
}

const RANGE_TO_DAYS: Record<string, number> = { "1M": 30, "3M": 90, "6M": 180, "1Y": 365, MAX: 1825 };

export async function historyCoingecko(id: string, range: string): Promise<Candle[]> {
  const days = RANGE_TO_DAYS[range] ?? 180;
  const res = await fetch(
    `https://api.coingecko.com/api/v3/coins/${id}/ohlc?vs_currency=usd&days=${days}`,
    { cache: "no-store" }
  );
  if (!res.ok) return [];
  const rows: number[][] = await res.json();
  return rows.map(([time, open, high, low, close]) => ({ time: time / 1000, open, high, low, close }));
}

export async function quoteFinnhub(symbols: string[]): Promise<Quote[]> {
  const key = process.env.FINNHUB_API_KEY;
  if (!key || symbols.length === 0) return [];
  const now = new Date().toISOString();
  const results = await Promise.all(
    symbols.map(async (symbol): Promise<Quote | null> => {
      try {
        const res = await fetch(`https://finnhub.io/api/v1/quote?symbol=${symbol}&token=${key}`, {
          cache: "no-store",
        });
        const body = await res.json();
        if (!body?.c) return null;
        return {
          market: "finnhub",
          symbol,
          price: body.c,
          changePct: body.dp ?? null,
          currency: "USD",
          asOf: now,
        };
      } catch {
        return null;
      }
    })
  );
  return results.filter((q): q is Quote => q !== null);
}
