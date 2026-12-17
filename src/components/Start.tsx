"use client";
import { startTransition, useState, ViewTransition } from "react";
import AiNote from "./AiNote";
import { useChat } from "./ChatContext";
import { TOPICS } from "./topics";

/** The landing page: asks for the city, then what the person wants to know about it. The answer opens in the chat. */
export default function Start() {
  const { send } = useChat();
  const [place, setPlace] = useState("");
  const [draft, setDraft] = useState("");
  const cityName = place.split(",")[0];

  // A transition, so the two steps crossfade.
  const goTo = (p: string, d = "") =>
    startTransition(() => {
      setPlace(p);
      setDraft(d);
    });

  function ask(question: string) {
    const q = question.trim().replace(/[?.!]+$/, "");
    send(q.toLowerCase().includes(cityName.toLowerCase()) ? question : `${q} in ${place}?`);
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const value = draft.trim();
    if (!value) return;
    if (place) return ask(value);
    // Someone who types a whole question instead of a city goes straight to the chat, which asks for the city if it's missing.
    if (value.includes("?") || value.split(/\s+/).length > 6) return send(value);
    goTo(value);
  }

  return (
    <ViewTransition update="vt-swap" exit="vt-fade-out" default="none">
      <div className="mx-auto flex min-h-[70vh] max-w-3xl flex-col items-center justify-center gap-8 text-center">
        <h1 className="font-serif text-5xl leading-[0.95] tracking-[-0.03em] text-balance sm:text-7xl">
          {place ? (
            <>
              What do you want to know about <em>{cityName}?</em>
            </>
          ) : (
            <>
              See who&apos;s helping <em className="block">in your city.</em>
            </>
          )}
        </h1>
        <div className="flex w-full max-w-xl flex-col items-center gap-4">
          <ViewTransition name="chat-panel" share="vt-morph" default="none">
            <form onSubmit={submit} className="flex w-full items-center gap-2 rounded-2xl border-2 border-ink bg-cream p-2 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-forest">
              <input
                key={place ? "question" : "city"}
                autoFocus={!!place}
                aria-label={place ? `What do you want to know about ${cityName}?` : "What's your city?"}
                autoComplete={place ? "off" : "address-level2"}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={place ? "Ask anything" : "What's your city?"}
                className="min-w-0 flex-1 bg-transparent px-3 py-2 text-lg outline-none! placeholder:text-ink/60"
              />
              <button disabled={!draft.trim()} aria-label={place ? "Ask" : "Next"} className="btn px-3!">
                <svg aria-hidden="true" viewBox="0 0 20 20" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M4 10h12M11 5l5 5-5 5" />
                </svg>
              </button>
            </form>
          </ViewTransition>
          {place && (
            <div className="flex flex-wrap justify-center gap-2">
              {TOPICS.map(([label, question]) => (
                <button key={label} onClick={() => ask(question)} className="rounded-full bg-sand px-4 py-1.5 text-sm font-medium text-ink/75 hover:bg-lilac hover:text-ink">
                  {label}
                </button>
              ))}
            </div>
          )}
          {place && (
            <button onClick={() => goTo("", place)} className="text-sm font-semibold text-forest hover:underline">
              Change city
            </button>
          )}
          <AiNote />
        </div>
        {!place && (
          <p className="max-w-2xl text-[13px] leading-relaxed text-balance md:text-sm text-ink/75">
            When something happens in your city, it&apos;s hard to know who to turn to. Ask about any city or issue to see which local groups are
            responding, what they need and how you can help, with sources.
          </p>
        )}
      </div>
    </ViewTransition>
  );
}
