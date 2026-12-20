"use client";
import { useEffect } from "react";
import type { Org, Signal } from "@/lib/db";
import { useChat, type Message } from "./ChatContext";

// Words that say nothing about which issue a question is about, including what the person wants to do (volunteer, donate,
// track policy): those fit almost any story, so they'd pull in unrelated ones.
const STOP = new Set(
  `a about after again all also an and any are as at be been being but by can could did do does doing for from get getting give had has have
  help helping helps how i if in into is it its just like many may me more most my near need needs new not of on or our out over please
  some such than that the their them then there these they this those to up us want was way we were what when where which who whom why will
  with would you your yours city cities local community communities area areas organization organizations org orgs group groups nonprofit
  nonprofits people person working works work service services program programs support supports find know tell list show anyone someone
  today right now recent recently news update updates issue issues happening going
  volunteer volunteers volunteering donate donating donation donations donor give giving fund funds funder funders money track
  tracking watch policy policies law laws bill bills join involved`.split(/\s+/)
);

/** A word's plain form, so "families" matches "family" and "programs" matches "program". */
function stem(w: string) {
  if (w.length > 5 && w.endsWith("ies")) return w.slice(0, -3) + "y";
  if (w.length > 5 && w.endsWith("ing")) return w.slice(0, -3);
  if (w.length > 4 && w.endsWith("es") && !w.endsWith("ses")) return w.slice(0, -2);
  if (w.length > 3 && w.endsWith("s") && !w.endsWith("ss")) return w.slice(0, -1);
  return w;
}

/** The meaningful words in some text, in their plain form. */
export function words(text: string, extraStop: Set<string> = new Set()) {
  return new Set(
    text
      .toLowerCase()
      .split(/[^a-z]+/)
      .filter((w) => w.length > 2 && !STOP.has(w) && !extraStop.has(w))
      .map(stem)
  );
}

/** How much `text` overlaps the conversation's words, each shared word counting its weight. */
function overlap(text: string, terms: Map<string, number>) {
  let score = 0;
  for (const w of words(text)) score += terms.get(w) ?? 0;
  return score;
}

// How many of the latest answers about a city shape its lists. Older questions fade, so the lists follow the conversation.
const RECENT_ANSWERS = 3;

/**
 * What the conversation about this city is after. The latest answer leads and each earlier one counts half as much,
 * so the lists change with every new question. `terms` weighs each meaningful word: the person's questions count
 * most, then the topics of the stories each answer picked, then (lightly) the answers' own text.
 */
export function useLatestAnswer(city: string, hasStories: boolean) {
  const { messages, matchStories } = useChat();
  // Every answer about this city, with what the person asked since the answer before it (a follow-up exchange counts too).
  const turns: { at: number; m: Message; asked: string }[] = [];
  let start = 0;
  messages.forEach((m, i) => {
    if (m.role !== "assistant" || m.followUp) return;
    const asked = messages.slice(start, i).filter((x) => x.role === "user").map((x) => x.text).join(" ");
    if (m.city?.slug === city) turns.push({ at: i, m, asked });
    start = i + 1;
  });
  const recent = turns.slice(-RECENT_ANSWERS).reverse();
  const answer = recent[0]?.m;
  // An answer given before the city's first news search picked no stories: match the ones found since, one at a time.
  const pending = hasStories ? recent.find((t) => t.m.matched === false) : undefined;
  useEffect(() => {
    if (pending) matchStories(pending.at, pending.asked);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs when an answer first needs matching
  }, [pending?.at]);
  const placeWords = words(answer?.city?.name ?? "");
  const terms = new Map<string, number>();
  const add = (text: string, weight: number) => {
    for (const w of words(text, placeWords)) terms.set(w, Math.max(terms.get(w) ?? 0, weight));
  };
  recent.forEach(({ m, asked }, k) => {
    const fade = 0.5 ** k;
    // An answer's wording only breaks ties: it mentions many things in passing.
    add(m.text, 0.25 * fade);
    add((m.signals ?? []).slice(0, 3).flatMap((s) => s.topics).join(" "), 1 * fade);
    add(asked, 4 * fade);
  });
  // The latest answer's picks lead, then earlier ones'. Older answers only carry their top few stories.
  const storyIds = [...new Set(recent.flatMap(({ m }) => m.relatedIds ?? m.signals?.map((s) => s.id) ?? []))];
  const orgSlugs = [...new Set(recent.flatMap(({ m }) => (m.orgs ?? []).map((o) => o.slug).filter(Boolean)))];
  const asks = new Set(recent.flatMap(({ asked }) => [...words(asked, placeWords)]));
  return { answer, terms, asks, storyIds, orgSlugs };
}

/**
 * Sorts items from most to least relevant: `picked` ones (chosen by the answer) in their order, then `strong` matches
 * (a word of the question in the title, name, topics or focus areas), then the rest; within a group, by `score`.
 * The relevant group is the picked and strong ones, or else the few best scores.
 */
function rank<T>(items: T[], picked: (t: T) => number, score: (t: T) => number, strong: (t: T) => boolean) {
  const scored = items.map((t, i) => {
    const p = picked(t);
    return { t, i, p, s: score(t), tier: p >= 0 ? 0 : strong(t) ? 1 : 2 };
  });
  scored.sort((a, b) => a.tier - b.tier || (a.tier === 0 ? a.p - b.p : b.s - a.s || a.i - b.i));
  // Nothing picked or matched outright: the best word matches still make up the relevant group.
  if (!scored.some((x) => x.tier < 2)) for (const x of scored.slice(0, 6)) if (x.s > 0) x.tier = 1;
  return { top: scored.filter((x) => x.tier < 2).map((x) => x.t), rest: scored.filter((x) => x.tier === 2).map((x) => x.t) };
}

/** Whether `text` has any of the question's words. */
const mentions = (text: string, asks: Set<string>) => [...words(text)].some((w) => asks.has(w));

/** A city's stories, most relevant to the latest answer first. The answer's own picks lead; the rest go by shared words. */
export function rankStories(signals: Signal[], storyIds: number[], terms: Map<string, number>, asks: Set<string>) {
  const pos = new Map(storyIds.map((id, i) => [id, i]));
  return rank(
    signals,
    (s) => pos.get(s.id) ?? -1,
    (s) => overlap(s.title, terms) * 2 + overlap(s.topics.join(" "), terms) * 2 + overlap(`${s.summary} ${s.impact ?? ""}`, terms),
    (s) => mentions(`${s.title} ${s.topics.join(" ")}`, asks)
  );
}

/**
 * A city's organizations, most relevant to the latest answer first: the ones it recommended, then ones whose name or focus
 * matches the question, then the rest by shared words. Orgs linked to the answer's stories get a boost among the rest.
 */
export function rankOrgs(orgs: Org[], orgSlugs: string[], storyIds: number[], storyOrgs: Record<number, string[]>, terms: Map<string, number>, asks: Set<string>) {
  const pos = new Map(orgSlugs.map((slug, i) => [slug, i]));
  const linked = new Set(storyIds.flatMap((id) => storyOrgs[id] ?? []));
  return rank(
    orgs,
    (o) => pos.get(o.slug) ?? -1,
    (o) =>
      (linked.has(o.slug) ? 10 : 0) +
      overlap(o.name, terms) * 2 +
      overlap(o.focus_areas.join(" "), terms) * 2 +
      overlap(`${o.mission} ${o.needs.join(" ")}`, terms),
    (o) => mentions(`${o.name} ${o.focus_areas.join(" ")}`, asks)
  );
}
