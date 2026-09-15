import { NextRequest, NextResponse } from "next/server";
import { historyCoingecko, historyFinnhub } from "@/lib/terminal/instruments";

export async function GET(req: NextRequest) {
  const market = req.nextUrl.searchParams.get("market");
  const symbol = req.nextUrl.searchParams.get("symbol");
  const range = req.nextUrl.searchParams.get("range") ?? "6M";
  if (!market || !symbol) {
    return NextResponse.json({ error: "market and symbol are required" }, { status: 400 });
  }

  const candles =
    market === "coingecko" ? await historyCoingecko(symbol, range) : market === "finnhub" ? await historyFinnhub(symbol, range) : [];

  return NextResponse.json({ candles });
}
