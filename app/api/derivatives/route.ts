import { NextRequest, NextResponse } from "next/server";
import { fetchDerivatives, DEFAULT_PERP_SYMBOLS } from "@/lib/terminal/derivatives";

export async function GET(req: NextRequest) {
  const symbolsParam = req.nextUrl.searchParams.get("symbols");
  const symbols = symbolsParam ? symbolsParam.split(",") : [...DEFAULT_PERP_SYMBOLS];
  const rows = await fetchDerivatives(symbols);
  return NextResponse.json({ rows });
}
