import Link from "next/link";
import type { Signal } from "@/lib/db";

const KIND: Record<string, { label: string; cls: string }> = {
  news: { label: "News", cls: "bg-cream text-ink" },
  policy: { label: "Policy", cls: "bg-lilac text-ink" },
  org_update: { label: "Org update", cls: "bg-forest text-cream" },
};
function when(s: Signal) {
  const d = s.published_at ?? s.created_at;
  const t = new Date(d.includes("T") ? d : d.replace(" ", "T") + "Z");
  return isNaN(+t) ? "" : t.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export default function SignalCard({ s, hideOrgs }: { s: Signal; hideOrgs?: boolean }) {
  const k = KIND[s.kind];
  return (
    <article className="card">
      <div className="mb-1.5 flex flex-wrap items-center gap-2 text-xs">
        <span className={`rounded-full px-2.5 py-0.5 font-semibold ${k.cls}`}>{k.label}</span>
        {s.policy_status && <span className="pill">{s.policy_status}</span>}
        {s.update_type && <span className="pill">{s.update_type}</span>}
        {s.urgency === "high" && <span className="rounded-full bg-coral px-2.5 py-0.5 font-semibold text-ink">Urgent</span>}
        <span className="text-ink/60">
          {when(s)}
          {s.source_name ? ` · ${s.source_name}` : ""}
        </span>
      </div>
      <h3 className="font-serif text-2xl leading-tight tracking-[-0.01em]">
        {s.url ? (
          <a href={s.url} target="_blank" rel="noreferrer" className="hover:underline">
            {s.title}
          </a>
        ) : (
          s.title
        )}
      </h3>
      <p className="mt-1 text-sm text-ink/75">{s.summary}</p>
      {s.impact && <p className="mt-2 text-sm text-ink"><span className="font-medium">Why it matters: </span>{s.impact}</p>}
      <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs">
        {!hideOrgs &&
          s.orgs.map((o) => (
            <Link
              key={o.slug}
              href={`/orgs/${o.slug}?city=${s.city}`}
              title={o.reason ?? undefined}
              className="rounded-full border border-ink bg-cream px-2.5 py-0.5 font-medium text-ink hover:bg-lilac"
            >
              {o.name}
            </Link>
          ))}
        {s.topics.map((t) => (
          <span key={t} className="pill">
            #{t}
          </span>
        ))}
        {s.created_by === "tavily+claude" && <span className="ml-auto text-ink/60">found by Tavily · read by Claude</span>}
      </div>
    </article>
  );
}
