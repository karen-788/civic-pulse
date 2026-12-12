import Link from "next/link";
import { listOrgs, listSignals } from "@/lib/db";

export const dynamic = "force-dynamic";

const SOURCE: Record<string, string> = { news: "Discovered in the news", org: "Added by the org", web: "From website", seed: "" };

export default async function Orgs({ searchParams }: { searchParams: Promise<{ q?: string; focus?: string }> }) {
  const { q, focus } = await searchParams;
  let orgs = listOrgs();
  const focuses = [...new Set(orgs.flatMap((o) => o.focus_areas))].sort();
  if (q) {
    const ql = q.toLowerCase();
    orgs = orgs.filter((o) => [o.name, o.mission, o.neighborhood, ...o.focus_areas].join(" ").toLowerCase().includes(ql));
  }
  if (focus) orgs = orgs.filter((o) => o.focus_areas.includes(focus));
  const counts = new Map<string, number>();
  for (const s of listSignals({ limit: 500 })) for (const o of s.orgs) counts.set(o.slug, (counts.get(o.slug) ?? 0) + 1);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Organizations</h1>
          <p className="mt-1 text-stone-600">Who&apos;s doing the work in San Francisco. The list grows as Claude finds orgs in the news.</p>
        </div>
        <form className="flex gap-2">
          <input name="q" defaultValue={q} placeholder="Search name, issue, neighborhood" className="w-72 rounded-full border border-stone-300 bg-white px-4 py-1.5 text-sm" />
        </form>
      </div>
      <div className="flex flex-wrap gap-1.5 text-xs">
        <Link href="/orgs" className={`rounded-full px-2.5 py-1 ${!focus ? "bg-stone-900 text-white" : "bg-stone-100 text-stone-600"}`}>All</Link>
        {focuses.map((f) => (
          <Link key={f} href={`/orgs?focus=${encodeURIComponent(f)}`} className={`rounded-full px-2.5 py-1 ${focus === f ? "bg-orange-600 text-white" : "bg-stone-100 text-stone-600"}`}>
            {f}
          </Link>
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {orgs.map((o) => (
          <Link key={o.slug} href={`/orgs/${o.slug}`} className="flex flex-col rounded-lg border border-stone-200 bg-white p-4 hover:border-orange-300">
            <div className="flex items-start justify-between gap-2">
              <h2 className="font-medium">{o.name}</h2>
              {counts.get(o.slug) ? <span className="shrink-0 rounded-full bg-orange-100 px-2 text-xs text-orange-800">{counts.get(o.slug)} signals</span> : null}
            </div>
            <div className="text-xs text-stone-500">{o.neighborhood}</div>
            <p className="mt-2 line-clamp-3 text-sm text-stone-600">{o.mission}</p>
            {o.needs.length > 0 && <p className="mt-2 text-xs font-medium text-red-700">Needs: {o.needs.join(", ")}</p>}
            <div className="mt-auto flex flex-wrap gap-1 pt-3 text-xs">
              {o.focus_areas.map((f) => <span key={f} className="rounded-full bg-stone-100 px-2 py-0.5 text-stone-600">{f}</span>)}
              {SOURCE[o.source] && <span className="ml-auto text-stone-400">{SOURCE[o.source]}</span>}
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
