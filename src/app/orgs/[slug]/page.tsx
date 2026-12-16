import { notFound, redirect } from "next/navigation";
import SignalCard from "@/components/SignalCard";
import UpdateForm from "@/components/UpdateForm";
import { getOrg, listSignals } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function OrgPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ city?: string }> }) {
  const { slug } = await params;
  const org = getOrg(slug);
  if (!org) notFound();
  // Keep the header and chat on the org's own city, including for links without one.
  if ((await searchParams).city !== org.city) redirect(`/orgs/${slug}?city=${org.city}`);
  const signals = listSignals({ city: org.city, orgSlug: slug });
  const updates = signals.filter((s) => s.kind === "org_update");
  const external = signals.filter((s) => s.kind !== "org_update");

  return (
    <div className="grid gap-8 lg:grid-cols-3">
      <div className="space-y-4 lg:col-span-1">
        <div>
          <h1 className="display">{org.name}</h1>
          <div className="text-sm text-ink/70">{org.neighborhood}</div>
        </div>
        <p className="text-ink/75">{org.mission}</p>
        {org.website && (
          <a href={org.website} target="_blank" rel="noreferrer" className="block text-sm text-forest hover:underline">
            {org.website.replace(/^https?:\/\//, "")}
          </a>
        )}
        <div className="flex flex-wrap gap-1 text-xs">
          {org.focus_areas.map((f) => <span key={f} className="pill">{f}</span>)}
        </div>
        {org.needs.length > 0 && (
          <div className="rounded-2xl bg-amber p-4 text-sm">
            <div className="font-semibold">Current needs</div>
            <div className="mt-1">{org.needs.join(" · ")}</div>
          </div>
        )}
        {org.source === "news" && <p className="text-xs text-ink/70">Claude added this org after finding it in the news. Is this you? Post an update to claim it.</p>}
        <UpdateForm slug={org.slug} needs={org.needs} />
      </div>
      <div className="space-y-6 lg:col-span-2">
        <section className="space-y-3">
          <h2 className="heading">Updates from {org.name}</h2>
          {updates.length ? updates.map((s) => <SignalCard key={s.id} s={s} hideOrgs />) : <p className="text-sm text-ink/70">No updates posted yet.</p>}
        </section>
        <section className="space-y-3">
          <h2 className="heading">News &amp; policy affecting this org</h2>
          {external.length ? external.map((s) => <SignalCard key={s.id} s={s} />) : <p className="text-sm text-ink/70">Nothing linked yet. Refresh the Pulse to look for news.</p>}
        </section>
      </div>
    </div>
  );
}
