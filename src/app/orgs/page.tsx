import Link from "next/link";
import { requireCity } from "@/lib/city";
import { listOrgs, listSignals } from "@/lib/db";

export const dynamic = "force-dynamic";

const SOURCE: Record<string, string> = { news: "Discovered in the news", org: "Added by the org", web: "Found on the web", seed: "" };

export default async function Orgs({ searchParams }: { searchParams: Promise<{ city?: string }> }) {
  const city = await requireCity(searchParams);
  const orgs = listOrgs(city.slug);
  const counts = new Map<string, number>();
  for (const s of listSignals({ city: city.slug, limit: 500 })) for (const o of s.orgs) counts.set(o.slug, (counts.get(o.slug) ?? 0) + 1);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="display">Organizations</h1>
        <p className="mt-4 text-lg text-ink/75">Who&apos;s doing the work in {city.name}. The list grows as Claude finds orgs in the news, on the web and through your questions.</p>
      </div>
      {orgs.length === 0 && <p className="text-ink/70">No organizations yet. They appear as Claude finds them.</p>}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {orgs.map((o) => (
          <Link key={o.slug} href={`/orgs/${o.slug}?city=${city.slug}`} className="card flex flex-col hover:border-ink">
            <div className="flex items-start justify-between gap-2">
              <h2 className="font-serif text-2xl leading-tight tracking-[-0.01em]">{o.name}</h2>
              {counts.get(o.slug) ? <span className="shrink-0 rounded-full bg-lilac px-2.5 py-0.5 text-xs font-medium text-ink">{counts.get(o.slug)} {counts.get(o.slug) === 1 ? "signal" : "signals"}</span> : null}
            </div>
            <div className="text-xs text-ink/70">{o.neighborhood}</div>
            <p className="mt-2 line-clamp-3 text-sm text-ink/75">{o.mission}</p>
            {o.needs.length > 0 && <p className="mt-2 text-xs font-semibold text-ink">Needs: {o.needs.join(", ")}</p>}
            <div className="mt-auto flex flex-wrap gap-1 pt-3 text-xs">
              {o.focus_areas.map((f) => <span key={f} className="pill">{f}</span>)}
              {SOURCE[o.source] && <span className="ml-auto text-ink/60">{SOURCE[o.source]}</span>}
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
