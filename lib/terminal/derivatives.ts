const BASE_URL = "https://api.coinalyze.net/v1";

export const DEFAULT_PERP_SYMBOLS = [
  "BTCUSDT_PERP.A",
  "ETHUSDT_PERP.A",
  "SOLUSDT_PERP.A",
  "XRPUSDT_PERP.A",
  "DOGEUSDT_PERP.A",
] as const;

export type DerivativeRow = {
  symbol: string;
  base: string;
  fundingRatePct: number | null;
  openInterest: number | null;
  longPct: number | null;
  shortPct: number | null;
};

function baseAssetOf(symbol: string) {
  // e.g. "BTCUSDT_PERP.A" -> "BTC"
  return symbol.split("USDT")[0];
}

export async function fetchDerivatives(symbols: string[]): Promise<DerivativeRow[]> {
  const key = process.env.COINALYZE_API_KEY;
  if (!key || symbols.length === 0) return [];

  const symbolsParam = symbols.join(",");
  const headers = { "api-key": key };

  const [fundingRes, oiRes, lsRes] = await Promise.all([
    fetch(`${BASE_URL}/funding-rate?symbols=${symbolsParam}`, { headers, cache: "no-store" }),
    fetch(`${BASE_URL}/open-interest?symbols=${symbolsParam}`, { headers, cache: "no-store" }),
    fetch(`${BASE_URL}/long-short-ratio-history?symbols=${symbolsParam}&interval=1hour&from=${Math.floor(Date.now() / 1000) - 3600}&to=${Math.floor(Date.now() / 1000)}`, {
      headers,
      cache: "no-store",
    }),
  ]);

  if (!fundingRes.ok || !oiRes.ok) return [];

  const funding: Array<{ symbol: string; value: number }> = await fundingRes.json();
  const oi: Array<{ symbol: string; value: number }> = await oiRes.json();
  const ls: Array<{ symbol: string; history: Array<{ l: number; s: number }> }> = lsRes.ok
    ? await lsRes.json()
    : [];

  const fundingMap = new Map(funding.map((f) => [f.symbol, f.value]));
  const oiMap = new Map(oi.map((o) => [o.symbol, o.value]));
  const lsMap = new Map(ls.map((l) => [l.symbol, l.history[l.history.length - 1]]));

  return symbols.map((symbol) => {
    const latestLs = lsMap.get(symbol);
    return {
      symbol,
      base: baseAssetOf(symbol),
      // Coinalyze returns this already as a percentage (cross-checked against
      // CoinGecko's /derivatives for the same Binance BTCUSDT perp: both
      // reported ~0.005-0.009 at the same moment) — do not multiply by 100.
      fundingRatePct: fundingMap.get(symbol) ?? null,
      openInterest: oiMap.get(symbol) ?? null,
      longPct: latestLs?.l ?? null,
      shortPct: latestLs?.s ?? null,
    };
  });
}
