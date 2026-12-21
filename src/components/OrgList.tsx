"use client";
import Link from "next/link";
import type { Org } from "@/lib/db";
import { rankOrgs, useLatestAnswer } from "./relevance";

const SOURCE: Record<string, string> = { news: "Discovered in the news", org: "Added by the org", web: "Found on the web", seed: "" };

/**
 * A city's organizations. After a chat answer about this city, all of them are sorted from most to least relevant to the
 * conversation: the ones it recommended, then the ones linked to its stories, then the rest by how well they match.
 * `storyOrgs` maps each story id to the slugs of its linked orgs; `counts` is how many stories each org is linked to.
 */
export default function OrgList({ city, orgs, storyOrgs, counts }: { city: string; orgs: Org[]; storyOrgs: Record<number, string[]>; counts: Record<string, number> }) {
  const { answer, terms, asks, storyIds, orgSlugs } = useLatestAnswer(city, Object.keys(storyOrgs).length > 0);
  const { top, rest } = answer ? rankOrgs(orgs, orgSlugs, storyIds, storyOrgs, terms, asks) : { top: [], rest: orgs };

  const grid = (list: Org[]) => (
    <div className="grid gap-3 lg:grid-cols-2">
      {list.map((o) => (
        <OrgCard key={o.slug} o={o} city={city} count={counts[o.slug] ?? 0} />
      ))}
    </div>
  );

  // The id tells PageShell the list is on screen, so it can return to where the person left off.
  return (
    <div id="results-start" className="scroll-mt-32 space-y-6 md:scroll-mt-28">
      {top.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-sm font-semibold text-ink/70">Most relevant to your question</h2>
          {grid(top)}
        </div>
      )}
      {rest.length > 0 && (
        <div className="space-y-3">
          {top.length > 0 && <h2 className="pt-2 text-sm font-semibold text-ink/70">More organizations</h2>}
          {grid(rest)}
        </div>
      )}
    </div>
  );
}

function OrgCard({ o, city, count }: { o: Org; city: string; count: number }) {
  return (
    <Link href={`/orgs/${o.slug}?city=${city}`} className="card flex flex-col hover:border-ink">
      <div className="flex items-start justify-between gap-2">
        <h3 className="font-serif text-2xl leading-tight tracking-[-0.01em]">{o.name}</h3>
        {count ? <span className="shrink-0 rounded-full bg-lilac px-2.5 py-0.5 text-xs font-medium text-ink">{count} {count === 1 ? "signal" : "signals"}</span> : null}
      </div>
      <div className="text-xs text-ink/70">{o.neighborhood}</div>
      <p className="mt-2 line-clamp-3 text-sm text-ink/75">{o.mission}</p>
      {o.needs.length > 0 && <p className="mt-2 text-xs font-semibold text-ink">Needs: {o.needs.join(", ")}</p>}
      <div className="mt-auto flex flex-wrap gap-1 pt-3 text-xs">
        {o.focus_areas.map((f) => <span key={f} className="pill">{f}</span>)}
        {SOURCE[o.source] && <span className="ml-auto text-ink/60">{SOURCE[o.source]}</span>}
      </div>
    </Link>
  );
}
