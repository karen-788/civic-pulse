import { matchSignals } from "@/lib/ai";
import { getCity } from "@/lib/db";

export const maxDuration = 60;

/** Matches a city's stories to a question answered before they were found. */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { city?: string; question?: string; answer?: string };
  const city = body.city ? getCity(body.city) : null;
  if (!city) return Response.json({ error: "Choose a city or area first" }, { status: 400 });
  const question = String(body.question ?? "").slice(0, 2000);
  if (!question.trim()) return Response.json({ error: "No question to match" }, { status: 400 });
  try {
    return Response.json(await matchSignals(city, question, String(body.answer ?? "").slice(0, 4000)));
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 500 });
  }
}
