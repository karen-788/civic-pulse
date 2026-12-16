import Link from "next/link";
import SignalCard from "@/components/SignalCard";
import { requireCity } from "@/lib/city";
import { listOrgs, listSignals } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function Funders({ searchParams }: { searchParams: Promise<{ city?: string }> }) {
  const city = await requireCity(searchParams);
  const orgs = listOrgs(city.slug);
  const urgent = listSignals({ city: city.slug, limit: 200 }).filter((s) => s.urgency === "high").slice(0, 8);
  const withNeeds = orgs.filter((o) => o.needs.length > 0);

  return (
    <div className="space-y-8">
      <div className="max-w-2xl">
        <h1 className="display">For funders &amp; partners</h1>
        <p className="mt-4 text-lg text-ink/75">Where help is needed now in {city.name}: urgent signals and organizations that have posted needs. Use the chat to research anything else.</p>
      </div>
      <div className="grid gap-8 lg:grid-cols-3">
        <section className="space-y-3 lg:col-span-2">
          <h2 className="heading">Urgent signals</h2>
          {urgent.length ? urgent.map((s) => <SignalCard key={s.id} s={s} />) : <p className="text-sm text-ink/70">Nothing urgent right now.</p>}
        </section>
        <section className="space-y-3">
          <h2 className="heading">Organizations asking for help</h2>
          {withNeeds.length ? withNeeds.map((o) => (
            <Link key={o.slug} href={`/orgs/${o.slug}?city=${city.slug}`} className="card block hover:border-ink">
              <div className="font-medium">{o.name}</div>
              <div className="text-xs text-ink/70">{o.neighborhood}</div>
              <div className="mt-1 text-sm font-semibold text-ink">{o.needs.join(" · ")}</div>
            </Link>
          )) : <p className="text-sm text-ink/70">No posted needs yet.</p>}
        </section>
      </div>
    </div>
  );
}
