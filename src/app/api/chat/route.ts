import { after } from "next/server";
import { answerQuestion, linkOrgsToSignals, planChat, type ChatMessage } from "@/lib/ai";
import { CityLimitError, ensureCity, getCity, listCities, unsavedCity, type City } from "@/lib/db";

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

    // Over today's new-city limit, still answer from a live search, just without saving the city or its orgs.
    let city: City;
    let saved = true;
    try {
      city = ensureCity(plan.place);
    } catch (e) {
      if (!(e instanceof CityLimitError)) throw e;
      city = unsavedCity(plan.place);
      saved = false;
    }
    const cityRef = saved ? { slug: city.slug, name: city.name } : null;
    const lastAnswer = messages.findLastIndex((m) => m.role === "assistant" && !m.followUp);
    const asked = messages.slice(lastAnswer + 1).filter((m) => m.role === "assistant").length;
    if (plan.next === "follow_up" && plan.follow_up && asked < MAX_FOLLOW_UPS) {
      return Response.json({ type: "follow_up", text: plan.follow_up, suggestions: plan.suggestions.slice(0, 4), city: cityRef });
    }

    const { answer, ...rest } = await answerQuestion(city, plan.question || messages.at(-1)!.text, plan.searches, { save: saved });
    const text = saved
      ? answer
      : `${answer}\n\n(CivicPulse has added as many new cities as it can today, so this answer comes straight from a live web search and ${city.name} isn't saved yet.)`;
    // Orgs this answer added can be relevant to stories already on the city page. Linked after the reply is sent, so it doesn't wait.
    if (saved && rest.newOrgs) after(() => linkOrgsToSignals(city).catch((e) => console.error("Org linking failed:", e)));
    return Response.json({ type: "answer", text, city: cityRef, ...rest });
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 500 });
  }
}
