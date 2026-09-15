import { NextResponse } from "next/server";

type SourceCheck = {
  name: string;
  ok: boolean;
  status: number | null;
  detail: string;
};

async function checkCoinGecko(): Promise<SourceCheck> {
  try {
    const res = await fetch(
      "https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=usd",
      { cache: "no-store" }
    );
    const body = await res.json();
    const usd = body?.bitcoin?.usd;
    return {
      name: "CoinGecko (crypto, global/USD)",
      ok: res.ok && !!usd,
      status: res.status,
      detail: usd ? `BTC/USD: ${usd}` : "unexpected response shape",
    };
  } catch (err) {
    return { name: "CoinGecko (crypto, global/USD)", ok: false, status: null, detail: String(err) };
  }
}

async function checkOjkReksadana(): Promise<SourceCheck> {
  try {
    const res = await fetch("https://reksadana.ojk.go.id", { cache: "no-store" });
    const body = await res.text();
    const blocked = body.includes("Request Rejected") || body.includes("support ID");
    return {
      name: "reksadana.ojk.go.id (fund registry / NAB)",
      ok: res.ok && !blocked,
      status: res.status,
      detail: blocked
        ? "WAF block page returned (HTTP 200 but body is a rejection page) — plain HTTP requests don't get through"
        : `${body.length} bytes returned`,
    };
  } catch (err) {
    return { name: "reksadana.ojk.go.id (fund registry / NAB)", ok: false, status: null, detail: String(err) };
  }
}

async function checkFinnhub(): Promise<SourceCheck> {
  const key = process.env.FINNHUB_API_KEY;
  if (!key) {
    return {
      name: "Finnhub (US equities/ETFs)",
      ok: false,
      status: null,
      detail: "FINNHUB_API_KEY not set — sign up free at finnhub.io and add to apps/terminal/.env.local",
    };
  }
  try {
    const res = await fetch(`https://finnhub.io/api/v1/quote?symbol=AAPL&token=${key}`, {
      cache: "no-store",
    });
    const body = await res.json();
    const price = body?.c;
    return {
      name: "Finnhub (US equities/ETFs)",
      ok: res.ok && !!price,
      status: res.status,
      detail: price ? `AAPL last: ${price}` : `unexpected response: ${JSON.stringify(body)}`,
    };
  } catch (err) {
    return { name: "Finnhub (US equities/ETFs)", ok: false, status: null, detail: String(err) };
  }
}

export async function GET() {
  const results = await Promise.all([
    checkCoinGecko(),
    checkOjkReksadana(),
    checkFinnhub(),
  ]);
  return NextResponse.json({ checkedAt: new Date().toISOString(), results });
}
