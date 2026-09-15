# atensi terminal

Desktop watchlist terminal — a workspace you assemble from widgets
(watchlist, quote, chart, crypto derivatives, a bounded AI panel). Watches
markets, holds nothing: no funds, no orders, no advice.

Extracted from the `atensi.markets` monorepo (`apps/atensi-home/app/terminal`)
into its own repo/Vercel project, to be deployed at `terminal.atensi.markets`
— atensi.markets itself is becoming a company-profile site, with `atensi
generate` (`generate.atensi.markets`) as the flagship product. Separate repo,
nothing shared with either.

## Stack

- Next.js (App Router) + TypeScript + Tailwind
- `react-grid-layout` for the draggable/resizable widget grid, `lightweight-charts` for candles
- Finnhub (US equities), CoinGecko (global crypto, USD — see `lib/terminal/instruments.ts`
  for why CoinGecko and not a specific exchange), Coinalyze (derivatives),
  Yahoo Finance's unofficial chart endpoint (equity history), Alibaba Cloud
  DashScope/Model Studio (the AI Assist widget)

No auth, no database — this app is stateless server-side. Watchlist and
grid layout persist in the browser's `localStorage` only.

## Environment variables

Copy `.env.example` to `.env` and fill in real values (matches
`apps/atensi-home`'s own convention from before this was split out — if
you already have that file, copy it here as-is):

| Variable | Where to get it |
|---|---|
| `FINNHUB_API_KEY` | https://finnhub.io/register — free tier, 30-60 calls/min |
| `DASHSCOPE_API_KEY` | Alibaba Cloud Model Studio console. International endpoint confirmed working; the China endpoint (`dashscope.aliyuncs.com`) needs a separate account/key. |
| `COINALYZE_API_KEY` | https://coinalyze.net — free tier, 40 calls/min, header is `api-key` not Bearer auth |

## Run it locally

```bash
npm install
npm run dev
```

Open http://localhost:3000. Data-source health check lives at `/diagnostics`.

## What changed in the move out of atensi.markets

- Every `/terminal/api/...` fetch path became `/api/...` (this app no
  longer lives under an `atensi.markets/terminal` route prefix).
- The header's "← home" link is now an absolute `https://atensi.markets`
  URL instead of a relative `/` — a relative link would just reload this
  app instead of leaving it.
- `components/atensi/Logotype.tsx` moved to `components/Logotype.tsx` — it
  was the one dependency this app had on code outside `terminal/` in the
  old monorepo.
- The Tailwind `@theme` brand-token override (recoloring Tailwind's stock
  black/zinc/emerald palette to the atensi.markets brand) used to read its
  actual color values from `--at-*` custom properties defined once in
  `styles/atensi.css` on the marketing site, loaded globally there. That
  file doesn't exist in this repo, so `app/globals.css` now defines those
  tokens itself, as literal values. **They are a copy, not shared** — if
  the brand palette changes on atensi.markets, it has to change here too,
  by hand.
- The construction-notice banner (same one atensi.markets shows) is
  ported into this app's own root layout for the same reason.

## Known limitations (carried over, not introduced by the move)

- No rate limiting or auth on any API route here.
- CoinGecko's free tier is rate-limited (~10-30 req/min shared pool); the
  quotes endpoint has a 15s cache to blunt polling from multiple open
  widgets, flagged in `lib/terminal/instruments.ts` if it's ever not enough.
- The AI Assist widget's DashScope calls are an open metered cost with no
  cap.
