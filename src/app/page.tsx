import Link from "next/link";
import RefreshButton from "@/components/RefreshButton";
import SignalCard from "@/components/SignalCard";
import { listSignals, stats } from "@/lib/db";

export const dynamic = "force-dynamic";

const FILTERS = [
  ["", "Everything"],
  ["policy", "Policy"],
  ["news", "News"],
  ["org_update", "Org updates"],
] as const;

export default async function Home({ searchParams }: { searchParams: Promise<{ kind?: string; topic?: string }> }) {
  const { kind, topic } = await searchParams;
  let signals = listSignals({ kind: kind || undefined });
  if (topic) signals = signals.filter((s) => s.topics.includes(topic));
  const st = stats();
  const topics = [...new Set(listSignals({ limit: 200 }).flatMap((s) => s.topics))].slice(0, 14);

  return (
    <div className="space-y-8">
      <section className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl">
          <h1 className="text-3xl font-semibold tracking-tight">What&apos;s changing for San Francisco&apos;s community organizations</h1>
          <p className="mt-2 text-stone-600">
            A living directory: news, City Hall and Sacramento policy, and updates from the orgs themselves, linked to who&apos;s doing the
            work and what they need.
          </p>
        </div>
        <RefreshButton />
      </section>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {[
          ["Organizations", st.orgs],
          ["Policy signals", st.policies],
          ["News signals", st.news],
          ["Org updates", st.updates],
          ["Urgent", st.urgent],
        ].map(([l, n]) => (
          <div key={l} className="rounded-lg border border-stone-200 bg-white p-3">
            <div className="text-2xl font-semibold">{n}</div>
            <div className="text-xs text-stone-500">{l}</div>
          </div>
        ))}
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          {FILTERS.map(([k, l]) => (
            <Link
              key={k}
              href={k ? `/?kind=${k}` : "/"}
              className={`rounded-full px-3 py-1 ${(kind ?? "") === k ? "bg-stone-900 text-white" : "bg-white border border-stone-200 text-stone-700"}`}
            >
              {l}
            </Link>
          ))}
          <span className="mx-1 text-stone-300">|</span>
          {topics.map((t) => (
            <Link
              key={t}
              href={`/?${kind ? `kind=${kind}&` : ""}topic=${encodeURIComponent(t)}`}
              className={`rounded-full px-2.5 py-1 text-xs ${topic === t ? "bg-orange-600 text-white" : "bg-stone-100 text-stone-600"}`}
            >
              #{t}
            </Link>
          ))}
        </div>

        {signals.length === 0 ? (
          <div className="rounded-lg border border-dashed border-stone-300 bg-white p-10 text-center text-stone-500">
            No signals yet. Press <span className="font-medium text-stone-700">Refresh from the live web</span> to pull this month&apos;s
            news and policy with Tavily and let Claude sort it.
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {signals.map((s) => (
              <SignalCard key={s.id} s={s} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
