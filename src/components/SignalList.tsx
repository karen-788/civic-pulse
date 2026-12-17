"use client";
import type { Signal } from "@/lib/db";
import { issueWords, sharesTopic, useLatestAnswer } from "./relevance";
import SignalCard from "./SignalCard";

/**
 * A city's stories. Every story related to the latest chat answer about this city comes first, most relevant first,
 * then everything else by urgency and date.
 */
export default function SignalList({ city, signals }: { city: string; signals: Signal[] }) {
  const { answer, storyIds } = useLatestAnswer(city);
  const byId = new Map([...(answer?.signals ?? []), ...signals].map((s) => [s.id, s]));
  const ranked = storyIds.map((id) => byId.get(id)).filter((s): s is Signal => !!s);
  // Backup for stories the answer didn't list: any on the same issue as its best matches (like housing) come next.
  const words = issueWords(ranked);
  const rankedIds = new Set(ranked.map((s) => s.id));
  const sameIssue = signals.filter((s) => !rankedIds.has(s.id) && sharesTopic(s.topics, words));
  const top = [...ranked, ...sameIssue];
  const ids = new Set(top.map((s) => s.id));
  const rest = signals.filter((s) => !ids.has(s.id));

  return (
    <>
      {top.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-sm font-semibold text-ink/70">Most relevant to your question</h2>
          <div className="grid gap-3 lg:grid-cols-2">
            {top.map((s) => (
              <SignalCard key={s.id} s={s} />
            ))}
          </div>
        </div>
      )}
      {rest.length > 0 && (
        <div className="space-y-3">
          {top.length > 0 && <h2 className="pt-2 text-sm font-semibold text-ink/70">More in the news</h2>}
          <div className="grid gap-3 lg:grid-cols-2">
            {rest.map((s) => (
              <SignalCard key={s.id} s={s} />
            ))}
          </div>
        </div>
      )}
    </>
  );
}
