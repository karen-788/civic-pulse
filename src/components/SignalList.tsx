"use client";
import type { Signal } from "@/lib/db";
import { rankStories, useLatestAnswer } from "./relevance";
import SignalCard from "./SignalCard";

/**
 * A city's stories. After a chat answer about this city, all of them are sorted from most to least relevant to the
 * conversation, with the relevant ones under their own heading. Before any answer, they go by urgency and date.
 */
export default function SignalList({ city, signals }: { city: string; signals: Signal[] }) {
  const { answer, terms, asks, storyIds } = useLatestAnswer(city, signals.length > 0);
  // Stories the answer picked but the page doesn't list yet (just found) are added.
  const known = new Set(signals.map((s) => s.id));
  const all = [...signals, ...(answer?.signals ?? []).filter((s) => !known.has(s.id))];
  const { top, rest } = answer ? rankStories(all, storyIds, terms, asks) : { top: [], rest: signals };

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
