import FirstSearch from "@/components/FirstSearch";
import SignalList from "@/components/SignalList";
import { getCity, listSignals, stats } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function Home({ searchParams }: { searchParams: Promise<{ city?: string }> }) {
  const { city: slug } = await searchParams;
  const city = typeof slug === "string" ? getCity(slug) : null;
  // Until a city is known, the chat in the layout is the whole page.
  if (!city) return null;
  const signals = listSignals({ city: city.slug });
  const st = stats(city.slug);

  return (
    <div className="space-y-8">
      <section className="max-w-2xl">
        <h1 className="display">What&apos;s changing in <em>{city.name}</em></h1>
      </section>

      <section id="pulse-stats" className="scroll-mt-32 md:scroll-mt-28 grid grid-cols-2 gap-6 rounded-[2rem] bg-forest p-8 text-center text-cream lg:grid-cols-4">
        {[
          ["Organizations", st.orgs],
          ["Policy", st.policies],
          ["News", st.news],
          ["Urgent", st.urgent],
        ].map(([l, n]) => (
          <div key={l}>
            <div className="font-serif text-5xl leading-none">{n}</div>
            <div className="mt-2 text-sm font-medium">{l}</div>
          </div>
        ))}
      </section>

      <section className="space-y-4">
        <FirstSearch key={city.slug} city={city.slug} cityName={city.name} auto={!city.refreshed_at} empty={signals.length === 0} />
        {/* Plain copies: database rows can't be passed to a client component as they are. */}
        <SignalList city={city.slug} signals={signals.map((s) => ({ ...s, orgs: s.orgs.map((o) => ({ ...o })) }))} />
      </section>
    </div>
  );
}
