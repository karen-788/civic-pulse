"use client";
import Link from "next/link";
import { useState } from "react";

type Brief = { answer: string; recommended_orgs: { slug: string; why: string }[]; sources: { title: string; url: string }[] };

const EXAMPLES = [
  "Which youth programs just lost funding and need bridge grants?",
  "Who is working on food insecurity in the Tenderloin?",
  "What upcoming policy changes should housing nonprofits prepare for?",
];

export default function AskBox({ names }: { names: Record<string, string> }) {
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [b, setB] = useState<Brief | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function ask(question: string) {
    setQ(question);
    setBusy(true);
    setErr(null);
    setB(null);
    const r = await fetch("/api/ask", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ question }) });
    const j = await r.json();
    setBusy(false);
    if (!r.ok) return setErr(j.error);
    setB(j);
  }

  return (
    <div className="space-y-3 rounded-xl border border-stone-200 bg-white p-5">
      <h2 className="font-semibold">Ask CivicPulse</h2>
      <form onSubmit={(e) => { e.preventDefault(); ask(q); }} className="flex gap-2">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="What do you want to fund or understand?" className="flex-1 rounded-full border border-stone-300 px-4 py-2 text-sm" />
        <button disabled={busy || !q.trim()} className="rounded-full bg-orange-600 px-5 py-2 text-sm font-medium text-white disabled:opacity-60">{busy ? "Researching…" : "Ask"}</button>
      </form>
      <div className="flex flex-wrap gap-1.5">
        {EXAMPLES.map((e) => <button key={e} onClick={() => ask(e)} className="rounded-full bg-stone-100 px-2.5 py-1 text-xs text-stone-600 hover:bg-stone-200">{e}</button>)}
      </div>
      {busy && <p className="text-sm text-stone-500">Tavily is researching the live web while Claude reads our directory and signals…</p>}
      {err && <p className="text-sm text-red-600">{err}</p>}
      {b && (
        <div className="space-y-4 border-t border-stone-100 pt-4">
          <div className="space-y-2 whitespace-pre-line text-sm text-stone-800">{b.answer}</div>
          {b.recommended_orgs.length > 0 && (
            <div>
              <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-stone-500">Organizations to talk to</div>
              <ul className="space-y-1 text-sm">
                {b.recommended_orgs.map((o) => (
                  <li key={o.slug}><Link href={`/orgs/${o.slug}`} className="font-medium text-orange-700 hover:underline">{names[o.slug] ?? o.slug}</Link> · {o.why}</li>
                ))}
              </ul>
            </div>
          )}
          {b.sources.length > 0 && (
            <div className="text-xs text-stone-500">
              Sources: {b.sources.map((s, i) => <a key={s.url} href={s.url} target="_blank" rel="noreferrer" className="hover:underline">{i ? " · " : ""}{s.title}</a>)}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
