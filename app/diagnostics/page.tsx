"use client";

import { useEffect, useState } from "react";

type SourceCheck = {
  name: string;
  ok: boolean;
  status: number | null;
  detail: string;
};

export default function Home() {
  const [results, setResults] = useState<SourceCheck[] | null>(null);
  const [checkedAt, setCheckedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function runCheck() {
    setLoading(true);
    const res = await fetch("/api/check-sources", { cache: "no-store" });
    const body = await res.json();
    setResults(body.results);
    setCheckedAt(body.checkedAt);
    setLoading(false);
  }

  useEffect(() => {
    async function fetchOnMount() {
      const res = await fetch("/api/check-sources", { cache: "no-store" });
      const body = await res.json();
      setResults(body.results);
      setCheckedAt(body.checkedAt);
      setLoading(false);
    }
    fetchOnMount();
  }, []);

  return (
    <div className="min-h-screen bg-black font-mono text-zinc-100">
      <main className="mx-auto max-w-3xl px-6 py-10">
        <header className="mb-8 flex items-baseline justify-between border-b border-zinc-800 pb-4">
          <h1 className="text-sm uppercase tracking-widest text-emerald-400">
            atensi.markets — data source check
          </h1>
          <button
            onClick={runCheck}
            disabled={loading}
            className="rounded border border-zinc-700 px-3 py-1 text-xs text-zinc-300 hover:border-emerald-500 hover:text-emerald-400 disabled:opacity-50"
          >
            {loading ? "checking..." : "re-check"}
          </button>
        </header>

        {checkedAt && (
          <p className="mb-4 text-xs text-zinc-500">last checked: {checkedAt}</p>
        )}

        <div className="space-y-2">
          {results === null && <p className="text-zinc-500">checking sources...</p>}
          {results?.map((r) => (
            <div
              key={r.name}
              className="flex items-start justify-between gap-4 border border-zinc-800 bg-zinc-950 px-4 py-3 text-sm"
            >
              <div className="flex items-start gap-3">
                <span className={r.ok ? "text-emerald-400" : "text-red-400"}>
                  {r.ok ? "●" : "✕"}
                </span>
                <div>
                  <div className="text-zinc-100">{r.name}</div>
                  <div className="mt-0.5 text-xs text-zinc-500">{r.detail}</div>
                </div>
              </div>
              <div className="shrink-0 text-xs text-zinc-600">{r.status ?? "—"}</div>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
