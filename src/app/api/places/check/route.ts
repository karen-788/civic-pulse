import { checkPlace } from "@/lib/ai";

export const maxDuration = 30;

/** Whether a typed "City, State" is a real place: { exists, place, suggestions }. */
export async function POST(req: Request) {
  const { place } = (await req.json().catch(() => ({}))) as { place?: string };
  const text = String(place ?? "").trim();
  if (!text || text.length > 100) return Response.json({ error: "Type a city and state" }, { status: 400 });
  try {
    return Response.json(await checkPlace(text));
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 500 });
  }
}
