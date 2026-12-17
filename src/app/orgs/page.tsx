import OrgList from "@/components/OrgList";
import { requireCity } from "@/lib/city";
import { listOrgs, listSignals } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function Orgs({ searchParams }: { searchParams: Promise<{ city?: string }> }) {
  const city = await requireCity(searchParams);
  const orgs = listOrgs(city.slug);
  // Plain objects only: they go to a client component, which puts the ones relevant to the chat first.
  const counts: Record<string, number> = {};
  const storyOrgs: Record<number, string[]> = {};
  for (const s of listSignals({ city: city.slug, limit: 500 })) {
    storyOrgs[s.id] = s.orgs.map((o) => o.slug);
    for (const o of s.orgs) counts[o.slug] = (counts[o.slug] ?? 0) + 1;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="display">Organizations</h1>
        <p className="mt-4 text-lg text-ink/75">Who&apos;s doing the work in {city.name}.</p>
      </div>
      {orgs.length === 0 && <p className="text-ink/70">No organizations yet. Ask in the chat to find some.</p>}
      <OrgList city={city.slug} orgs={orgs.map((o) => ({ ...o, focus_areas: [...o.focus_areas], needs: [...o.needs] }))} storyOrgs={storyOrgs} counts={counts} />
    </div>
  );
}
