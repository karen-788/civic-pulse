import { suggestPlaces } from "@/lib/ai";

export const maxDuration = 30;

/** Real places a city typed without its state could be, like "Austin, Texas" and "Austin, Minnesota". */
export async function POST(req: Request) {
  const { city } = (await req.json().catch(() => ({}))) as { city?: string };
  const name = String(city ?? "").trim();
  if (!name || name.length > 60) return Response.json({ error: "Type a city name" }, { status: 400 });
  try {
    return Response.json({ places: await suggestPlaces(name) });
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 500 });
  }
}
