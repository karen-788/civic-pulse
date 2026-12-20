"use client";
import { startTransition, useState, ViewTransition } from "react";
import AiNote from "./AiNote";
import { useChat } from "./ChatContext";

/** Example questions for the second step. The city is added when one is sent. */
const EXAMPLES = [
  "What organizations are working on food insecurity?",
  "How can I help the youth in my community?",
  "Who is working on homelessness?",
  "Which groups support immigrant families?",
  "Where can I volunteer or donate?",
];

const STATES: Record<string, string> = {
  AL: "Alabama", AK: "Alaska", AZ: "Arizona", AR: "Arkansas", CA: "California", CO: "Colorado", CT: "Connecticut", DE: "Delaware",
  DC: "District of Columbia", FL: "Florida", GA: "Georgia", HI: "Hawaii", ID: "Idaho", IL: "Illinois", IN: "Indiana", IA: "Iowa",
  KS: "Kansas", KY: "Kentucky", LA: "Louisiana", ME: "Maine", MD: "Maryland", MA: "Massachusetts", MI: "Michigan", MN: "Minnesota",
  MS: "Mississippi", MO: "Missouri", MT: "Montana", NE: "Nebraska", NV: "Nevada", NH: "New Hampshire", NJ: "New Jersey",
  NM: "New Mexico", NY: "New York", NC: "North Carolina", ND: "North Dakota", OH: "Ohio", OK: "Oklahoma", OR: "Oregon",
  PA: "Pennsylvania", PR: "Puerto Rico", RI: "Rhode Island", SC: "South Carolina", SD: "South Dakota", TN: "Tennessee", TX: "Texas",
  UT: "Utah", VT: "Vermont", VA: "Virginia", WA: "Washington", WV: "West Virginia", WI: "Wisconsin", WY: "Wyoming",
};
const STATE_NAMES = new Map(Object.entries(STATES).flatMap(([abbr, name]) => [[abbr.toLowerCase(), name], [name.toLowerCase(), name]]));

/**
 * Checks a typed location has both a city and a state. Returns the place to use, or what's missing.
 * "Oakland, CA", "Oakland CA" and "Oakland, California" all pass; so does a city with a country after a comma, like "London, UK".
 */
function checkPlace(value: string): { place: string } | { missing: "state"; city: string } | { missing: "city"; state: string } {
  let text = value.replace(/\s+/g, " ").replace(/[.,\s]+$/, "").trim();
  // "oakland ca" reads as "Oakland ca" (the state is filled in below). Anything with capitals is left as typed.
  if (text === text.toLowerCase()) text = text.replace(/\b[a-z]/g, (c) => c.toUpperCase()).replace(/, ([A-Z][a-z])$/, (_, c: string) => `, ${c.toUpperCase()}`);
  const [first, ...more] = text.split(",").map((p) => p.trim());
  const second = more.join(", ");
  const stateOf = (t: string) => STATE_NAMES.get(t.toLowerCase().replace(/\./g, ""));
  if (second) {
    // "California, Oakland": the parts are the wrong way round.
    if (stateOf(first) && !stateOf(second)) return { place: `${second}, ${first}` };
    return { place: text };
  }
  if (stateOf(first)) return { missing: "city", state: stateOf(first)! };
  // No comma: a state at the end ("Oakland CA", "Salt Lake City Utah", "Kansas City Missouri").
  const parts = first.split(" ");
  for (let n = Math.min(3, parts.length - 1); n >= 1; n--) {
    const state = stateOf(parts.slice(-n).join(" "));
    if (state) return { place: `${parts.slice(0, -n).join(" ")}, ${state}` };
  }
  return { missing: "state", city: first };
}

/** The landing page: asks for the city, then what the person wants to know about it. The answer opens in the chat. */
export default function Start() {
  const { send } = useChat();
  const [place, setPlace] = useState("");
  const [draft, setDraft] = useState("");
  // What's missing from the location typed, shown under the box until it's added.
  const [needs, setNeeds] = useState<string | null>(null);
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
    const checked = checkPlace(value);
    if ("missing" in checked) {
      if (checked.missing === "state") {
        setNeeds(`Which state is ${checked.city} in? Add it after a comma, like ${checked.city}, CA.`);
        setDraft(`${checked.city}, `);
      } else {
        setNeeds(`Which city in ${checked.state}? Add it before the state, like Oakland, ${checked.state}.`);
      }
      return;
    }
    setNeeds(null);
    goTo(checked.place);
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
                aria-label={place ? `What do you want to know about ${cityName}?` : "What's your community? City, State"}
                autoComplete={place ? "off" : "address-level2"}
                value={draft}
                aria-invalid={!place && !!needs}
                aria-describedby={!place ? "place-hint" : undefined}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={place ? "Ask a question about your community" : "What's your community? City, State"}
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
            <div className="flex w-full flex-col items-center gap-2">
              <p className="text-sm font-semibold text-ink/75">Try asking</p>
              <div className="flex flex-wrap justify-center gap-2">
                {EXAMPLES.map((q) => (
                  <button key={q} onClick={() => ask(q)} className="rounded-full bg-sand px-4 py-1.5 text-sm font-medium text-ink/75 hover:bg-lilac hover:text-ink">
                    {q}
                  </button>
                ))}
              </div>
            </div>
          )}
          {place && (
            <button onClick={() => goTo("", place)} className="text-sm font-semibold text-forest hover:underline">
              Change city
            </button>
          )}
          {!place &&
            (needs ? (
              <p id="place-hint" role="alert" className="-mt-2 flex items-center gap-2 text-sm font-semibold text-ink">
                <span aria-hidden="true" className="flex size-5 shrink-0 items-center justify-center rounded-full bg-coral text-xs font-bold text-ink">
                  !
                </span>
                {needs}
              </p>
            ) : (
              <p id="place-hint" className="-mt-2 text-sm text-ink/75">
                Enter your city and state, like <span className="font-semibold text-ink">Oakland, CA</span>.
              </p>
            ))}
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
