import SignalCard from "@/components/SignalCard";
import { redirect } from "next/navigation";
import { requireCity } from "@/lib/city";
import { listSignals, SF_SLUG } from "@/lib/db";

export const dynamic = "force-dynamic";

const COLS = ["proposed", "in committee", "passed", "signed", "in effect"];

export default async function Policies({ searchParams }: { searchParams: Promise<{ city?: string }> }) {
  const city = await requireCity(searchParams);
  // The stage-by-stage board is an SF extra; other cities see policy in the Pulse feed.
  if (city.slug !== SF_SLUG) redirect(`/?city=${city.slug}`);
  const policies = listSignals({ city: city.slug, kind: "policy", limit: 200 });
  const cols = COLS.map((c) => ({ c, items: policies.filter((p) => (p.policy_status ?? "proposed") === c) })).filter(({ items }) => items.length > 0);
  return (
    <div className="space-y-10">
      <div>
        <h1 className="display">Policy tracker</h1>
        <p className="mt-4 text-lg text-ink/75">Laws, bills, ordinances and budget decisions that affect SF nonprofits, by stage.</p>
      </div>
      {policies.length === 0 && <p className="text-ink/70">No policy signals yet. Refresh from the Pulse page.</p>}
      {cols.map(({ c, items }) => (
        <section key={c} className="grid gap-4 border-t border-ink/20 pt-6 lg:grid-cols-[11rem_1fr] lg:gap-8">
          <h2 className="heading first-letter:uppercase lg:sticky lg:top-24 lg:self-start">
            {c} <span className="text-ink/60">({items.length})</span>
          </h2>
          <div className="grid items-start gap-3 md:grid-cols-2">
            {items.map((s) => (
              <SignalCard key={s.id} s={s} hideStage />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
