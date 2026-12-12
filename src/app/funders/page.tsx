import Link from "next/link";
import AskBox from "@/components/AskBox";
import SignalCard from "@/components/SignalCard";
import { listOrgs, listSignals } from "@/lib/db";

export const dynamic = "force-dynamic";

export default function Funders() {
  const orgs = listOrgs();
  const names = Object.fromEntries(orgs.map((o) => [o.slug, o.name]));
  const urgent = listSignals({ limit: 200 }).filter((s) => s.urgency === "high").slice(0, 8);
  const withNeeds = orgs.filter((o) => o.needs.length > 0);

  return (
    <div className="space-y-8">
      <div className="max-w-2xl">
        <h1 className="text-2xl font-semibold tracking-tight">For funders &amp; partners</h1>
        <p className="mt-1 text-stone-600">Where help is needed now: urgent signals, organizations that have posted needs, and a research assistant that checks the live web.</p>
      </div>
      <AskBox names={names} />
      <div className="grid gap-8 lg:grid-cols-3">
        <section className="space-y-3 lg:col-span-2">
          <h2 className="font-semibold">Urgent signals</h2>
          {urgent.length ? urgent.map((s) => <SignalCard key={s.id} s={s} />) : <p className="text-sm text-stone-500">Nothing urgent right now.</p>}
        </section>
        <section className="space-y-3">
          <h2 className="font-semibold">Organizations asking for help</h2>
          {withNeeds.length ? withNeeds.map((o) => (
            <Link key={o.slug} href={`/orgs/${o.slug}`} className="block rounded-lg border border-stone-200 bg-white p-3 hover:border-orange-300">
              <div className="font-medium">{o.name}</div>
              <div className="text-xs text-stone-500">{o.neighborhood}</div>
              <div className="mt-1 text-sm text-red-700">{o.needs.join(" · ")}</div>
            </Link>
          )) : <p className="text-sm text-stone-500">No posted needs yet.</p>}
        </section>
      </div>
    </div>
  );
}
