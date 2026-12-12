import SignalCard from "@/components/SignalCard";
import { listSignals } from "@/lib/db";

export const dynamic = "force-dynamic";

const COLS = ["proposed", "in committee", "passed", "signed", "in effect"];

export default function Policies() {
  const policies = listSignals({ kind: "policy", limit: 200 });
  const cols = COLS.map((c) => ({ c, items: policies.filter((p) => (p.policy_status ?? "proposed") === c) }));
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Policy tracker</h1>
        <p className="mt-1 text-stone-600">Laws, bills, ordinances and budget decisions that affect SF nonprofits, by stage.</p>
      </div>
      {policies.length === 0 && <p className="text-stone-500">No policy signals yet. Refresh from the Pulse page.</p>}
      <div className="grid gap-4 lg:grid-cols-5">
        {cols.map(({ c, items }) => (
          <div key={c} className="space-y-3">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-stone-500">
              {c} <span className="text-stone-400">({items.length})</span>
            </h2>
            {items.map((s) => (
              <SignalCard key={s.id} s={s} />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
