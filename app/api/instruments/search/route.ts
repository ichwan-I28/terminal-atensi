import { NextRequest, NextResponse } from "next/server";
import { searchCoingecko, searchFinnhub } from "@/lib/terminal/instruments";

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("q")?.trim() ?? "";
  if (q.length < 2) return NextResponse.json({ results: [] });

  const [coingecko, finnhub] = await Promise.all([searchCoingecko(q), searchFinnhub(q)]);
  return NextResponse.json({ results: [...coingecko, ...finnhub] });
}
