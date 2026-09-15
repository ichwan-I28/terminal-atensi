import { NextRequest, NextResponse } from "next/server";
import { detailCoingecko, detailFinnhub } from "@/lib/terminal/instruments";

export async function GET(req: NextRequest) {
  const market = req.nextUrl.searchParams.get("market");
  const symbol = req.nextUrl.searchParams.get("symbol");
  if (!market || !symbol) {
    return NextResponse.json({ error: "market and symbol are required" }, { status: 400 });
  }

  const detail =
    market === "coingecko" ? await detailCoingecko(symbol) : market === "finnhub" ? await detailFinnhub(symbol) : null;

  if (!detail) return NextResponse.json({ error: "not found" }, { status: 404 });
  return NextResponse.json({ detail });
}
