"use client";
import type { Signal } from "@/lib/db";
import { useChat } from "./ChatContext";

// Words too general to say two topics are the same issue.
const GENERAL = new Set(["community", "services", "service", "nonprofit", "nonprofits", "funding", "city", "local", "public", "programs", "program", "support", "budget", "government"]);

/** The meaningful words in a list of topics, like "affordable housing" -> affordable, housing. */
export function topicWords(topics: string[]) {
  return new Set(
    topics
      .flatMap((t) => t.toLowerCase().split(/[^a-z]+/))
      .filter((w) => w.length > 3 && !GENERAL.has(w))
  );
}

/** Whether any of these topics shares a word with `words`. */
export function sharesTopic(topics: string[], words: Set<string>) {
  return [...topicWords(topics)].some((w) => words.has(w));
}

/**
 * What the latest chat answer about this city points to, for putting the most relevant stories and organizations first:
 * its stories and orgs, most relevant first, and the issue words of its best matches (the backup for anything it left out).
 */
export function useLatestAnswer(city: string) {
  const { messages } = useChat();
  const answer = messages.findLast((m) => m.role === "assistant" && m.city?.slug === city && !m.followUp);
  // Older answers only carry their top few stories, without the full ranking.
  const storyIds = answer?.relatedIds ?? answer?.signals?.map((s) => s.id) ?? [];
  const orgSlugs = (answer?.orgs ?? []).map((o) => o.slug).filter(Boolean);
  return { answer, storyIds, orgSlugs };
}

/** The issue words of the best few stories an answer matched. */
export function issueWords(best: Signal[]) {
  return topicWords(best.slice(0, 3).flatMap((s) => s.topics));
}
