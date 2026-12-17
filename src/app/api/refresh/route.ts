import { discoverOrgs, linkOrgsToSignals, refreshFromWeb } from "@/lib/ai";
import { claimFirstRefresh, getCity, setDiscovered, setRefreshed } from "@/lib/db";

export const maxDuration = 300;

export async function POST(req: Request) {
  const { city: slug, first } = (await req.json().catch(() => ({}))) as { city?: string; first?: boolean };
  const city = slug ? getCity(slug) : null;
  if (!city) return Response.json({ error: "Choose a city or area first" }, { status: 400 });
  if (first && !claimFirstRefresh(city.slug)) return Response.json({ skipped: true });
  try {
    // A city's first refresh also builds its directory. If that part fails, the news still counts and the next refresh retries it.
    const [result, found] = await Promise.all([
      refreshFromWeb(city),
      city.discovered_at ? 0 : discoverOrgs(city).catch((e) => (console.error("Org discovery failed:", e), null)),
    ]);
    if (found !== null && !city.discovered_at) setDiscovered(city.slug);
    // Now that the directory and the news are both in, give every story its most relevant groups.
    await linkOrgsToSignals(city).catch((e) => console.error("Org linking failed:", e));
    setRefreshed(city.slug, true);
    return Response.json({ ...result, newOrgs: result.newOrgs + (found ?? 0) });
  } catch (e) {
    if (first) setRefreshed(city.slug, false);
    return Response.json({ error: (e as Error).message }, { status: 500 });
  }
}
