import { notFound } from "next/navigation";
import SignalCard from "@/components/SignalCard";
import UpdateForm from "@/components/UpdateForm";
import { getOrg, listSignals } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function OrgPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const org = getOrg(slug);
  if (!org) notFound();
  const signals = listSignals({ orgSlug: slug });
  const updates = signals.filter((s) => s.kind === "org_update");
  const external = signals.filter((s) => s.kind !== "org_update");

  return (
    <div className="grid gap-8 lg:grid-cols-3">
      <div className="space-y-4 lg:col-span-1">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{org.name}</h1>
          <div className="text-sm text-stone-500">{org.neighborhood}</div>
        </div>
        <p className="text-stone-700">{org.mission}</p>
        {org.website && (
          <a href={org.website} target="_blank" rel="noreferrer" className="block text-sm text-orange-700 hover:underline">
            {org.website.replace(/^https?:\/\//, "")}
          </a>
        )}
        <div className="flex flex-wrap gap-1 text-xs">
          {org.focus_areas.map((f) => <span key={f} className="rounded-full bg-stone-100 px-2 py-0.5 text-stone-600">{f}</span>)}
        </div>
        {org.needs.length > 0 && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm">
            <div className="font-medium text-red-800">Current needs</div>
            <div className="text-red-700">{org.needs.join(" · ")}</div>
          </div>
        )}
        {org.source === "news" && <p className="text-xs text-stone-500">Claude added this org after finding it in the news. Is this you? Post an update to claim it.</p>}
        <UpdateForm slug={org.slug} needs={org.needs} />
      </div>
      <div className="space-y-6 lg:col-span-2">
        <section className="space-y-3">
          <h2 className="font-semibold">Updates from {org.name}</h2>
          {updates.length ? updates.map((s) => <SignalCard key={s.id} s={s} hideOrgs />) : <p className="text-sm text-stone-500">No updates posted yet.</p>}
        </section>
        <section className="space-y-3">
          <h2 className="font-semibold">News &amp; policy affecting this org</h2>
          {external.length ? external.map((s) => <SignalCard key={s.id} s={s} />) : <p className="text-sm text-stone-500">Nothing linked yet. Refresh the Pulse to look for news.</p>}
        </section>
      </div>
    </div>
  );
}
