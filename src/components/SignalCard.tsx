import Link from "next/link";
import type { Signal } from "@/lib/db";

const KIND: Record<string, { label: string; cls: string }> = {
  news: { label: "News", cls: "bg-sky-100 text-sky-800" },
  policy: { label: "Policy", cls: "bg-violet-100 text-violet-800" },
  org_update: { label: "Org update", cls: "bg-emerald-100 text-emerald-800" },
};
const URG: Record<string, string> = {
  high: "border-l-red-500",
  medium: "border-l-amber-400",
  low: "border-l-stone-300",
};

function when(s: Signal) {
  const d = s.published_at ?? s.created_at;
  const t = new Date(d.includes("T") ? d : d.replace(" ", "T") + "Z");
  return isNaN(+t) ? "" : t.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export default function SignalCard({ s, hideOrgs }: { s: Signal; hideOrgs?: boolean }) {
  const k = KIND[s.kind];
  return (
    <article className={`rounded-lg border border-stone-200 border-l-4 ${URG[s.urgency]} bg-white p-4`}>
      <div className="mb-1.5 flex flex-wrap items-center gap-2 text-xs">
        <span className={`rounded px-1.5 py-0.5 font-medium ${k.cls}`}>{k.label}</span>
        {s.policy_status && <span className="rounded bg-stone-100 px-1.5 py-0.5 text-stone-700">{s.policy_status}</span>}
        {s.update_type && <span className="rounded bg-stone-100 px-1.5 py-0.5 text-stone-700">{s.update_type}</span>}
        {s.urgency === "high" && <span className="font-semibold text-red-600">Urgent</span>}
        <span className="text-stone-400">
          {when(s)}
          {s.source_name ? ` · ${s.source_name}` : ""}
        </span>
      </div>
      <h3 className="font-medium leading-snug">
        {s.url ? (
          <a href={s.url} target="_blank" rel="noreferrer" className="hover:underline">
            {s.title}
          </a>
        ) : (
          s.title
        )}
      </h3>
      <p className="mt-1 text-sm text-stone-600">{s.summary}</p>
      {s.impact && <p className="mt-2 text-sm text-stone-800"><span className="font-medium">Why it matters: </span>{s.impact}</p>}
      <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs">
        {!hideOrgs &&
          s.orgs.map((o) => (
            <Link
              key={o.slug}
              href={`/orgs/${o.slug}`}
              title={o.reason ?? undefined}
              className="rounded-full border border-orange-200 bg-orange-50 px-2 py-0.5 text-orange-800 hover:bg-orange-100"
            >
              {o.name}
            </Link>
          ))}
        {s.topics.map((t) => (
          <span key={t} className="rounded-full bg-stone-100 px-2 py-0.5 text-stone-600">
            #{t}
          </span>
        ))}
        {s.created_by === "tavily+claude" && <span className="ml-auto text-stone-400">found by Tavily · read by Claude</span>}
      </div>
    </article>
  );
}
