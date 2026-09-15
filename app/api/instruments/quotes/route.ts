import { NextRequest, NextResponse } from "next/server";
import { quoteCoingecko, quoteFinnhub } from "@/lib/terminal/instruments";

type WatchItem = { market: "coingecko" | "finnhub"; symbol: string };

export async function POST(req: NextRequest) {
  const body = await req.json();
  const items: WatchItem[] = body?.items ?? [];

  const coingeckoSymbols = items.filter((i) => i.market === "coingecko").map((i) => i.symbol);
  const finnhubSymbols = items.filter((i) => i.market === "finnhub").map((i) => i.symbol);

  const [coingecko, finnhub] = await Promise.all([
    quoteCoingecko(coingeckoSymbols),
    quoteFinnhub(finnhubSymbols),
  ]);

  return NextResponse.json({ quotes: [...coingecko, ...finnhub] });
}
