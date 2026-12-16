import { answerQuestion, planChat, type ChatMessage } from "@/lib/ai";
import { ensureCity, getCity, listCities } from "@/lib/db";

export const maxDuration = 180;

const MAX_FOLLOW_UPS = 2;

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { messages?: ChatMessage[]; city?: string };
    const messages = (body.messages ?? []).slice(-20).map((m) => ({ ...m, text: String(m.text).slice(0, 2000) }));
    if (!messages.at(-1)?.text.trim()) return Response.json({ error: "Type a message" }, { status: 400 });

    const current = body.city ? getCity(body.city) : null;
    const plan = await planChat(messages, current ? `${current.name}, ${current.region}, ${current.country}` : "", listCities());

    // The city or area is required, whatever the model decided. Nothing is looked up without it.
    if (!plan.place) {
      return Response.json({
        type: "follow_up",
        text: (plan.next === "follow_up" && plan.follow_up) || "Which city or area are you asking about?",
        suggestions: plan.suggestions.slice(0, 4),
        city: null,
      });
    }

    const city = ensureCity(plan.place);
    const cityRef = { slug: city.slug, name: city.name };
    const lastAnswer = messages.findLastIndex((m) => m.role === "assistant" && !m.followUp);
    const asked = messages.slice(lastAnswer + 1).filter((m) => m.role === "assistant").length;
    if (plan.next === "follow_up" && plan.follow_up && asked < MAX_FOLLOW_UPS) {
      return Response.json({ type: "follow_up", text: plan.follow_up, suggestions: plan.suggestions.slice(0, 4), city: cityRef });
    }

    const { answer, ...rest } = await answerQuestion(city, plan.question || messages.at(-1)!.text, plan.searches);
    return Response.json({ type: "answer", text: answer, city: cityRef, ...rest });
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 500 });
  }
}
