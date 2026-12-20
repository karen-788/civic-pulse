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

// Each state with real, well-known cities in it, offered when someone types only the state.
const STATES: Record<string, [name: string, cities: string[]]> = {
  AL: ["Alabama", ["Birmingham", "Montgomery", "Huntsville", "Mobile"]],
  AK: ["Alaska", ["Anchorage", "Fairbanks", "Juneau", "Wasilla"]],
  AZ: ["Arizona", ["Phoenix", "Tucson", "Mesa", "Flagstaff"]],
  AR: ["Arkansas", ["Little Rock", "Fayetteville", "Fort Smith", "Jonesboro"]],
  CA: ["California", ["Los Angeles", "San Francisco", "San Diego", "Oakland"]],
  CO: ["Colorado", ["Denver", "Colorado Springs", "Aurora", "Boulder"]],
  CT: ["Connecticut", ["Hartford", "New Haven", "Bridgeport", "Stamford"]],
  DE: ["Delaware", ["Wilmington", "Dover", "Newark"]],
  FL: ["Florida", ["Miami", "Orlando", "Tampa", "Jacksonville"]],
  GA: ["Georgia", ["Atlanta", "Savannah", "Augusta", "Athens"]],
  HI: ["Hawaii", ["Honolulu", "Hilo", "Kailua"]],
  ID: ["Idaho", ["Boise", "Idaho Falls", "Pocatello", "Coeur d'Alene"]],
  IL: ["Illinois", ["Chicago", "Springfield", "Peoria", "Rockford"]],
  IN: ["Indiana", ["Indianapolis", "Fort Wayne", "Bloomington", "South Bend"]],
  IA: ["Iowa", ["Des Moines", "Cedar Rapids", "Iowa City", "Davenport"]],
  KS: ["Kansas", ["Wichita", "Kansas City", "Topeka", "Lawrence"]],
  KY: ["Kentucky", ["Louisville", "Lexington", "Bowling Green", "Frankfort"]],
  LA: ["Louisiana", ["New Orleans", "Baton Rouge", "Shreveport", "Lafayette"]],
  ME: ["Maine", ["Portland", "Bangor", "Lewiston", "Augusta"]],
  MD: ["Maryland", ["Baltimore", "Annapolis", "Frederick", "Silver Spring"]],
  MA: ["Massachusetts", ["Boston", "Worcester", "Springfield", "Cambridge"]],
  MI: ["Michigan", ["Detroit", "Grand Rapids", "Lansing", "Ann Arbor"]],
  MN: ["Minnesota", ["Minneapolis", "St. Paul", "Duluth", "Rochester"]],
  MS: ["Mississippi", ["Jackson", "Gulfport", "Hattiesburg", "Biloxi"]],
  MO: ["Missouri", ["Kansas City", "St. Louis", "Springfield", "Columbia"]],
  MT: ["Montana", ["Billings", "Missoula", "Bozeman", "Helena"]],
  NE: ["Nebraska", ["Omaha", "Lincoln", "Grand Island", "Kearney"]],
  NV: ["Nevada", ["Las Vegas", "Reno", "Henderson", "Carson City"]],
  NH: ["New Hampshire", ["Manchester", "Nashua", "Concord", "Portsmouth"]],
  NJ: ["New Jersey", ["Newark", "Jersey City", "Paterson", "Trenton"]],
  NM: ["New Mexico", ["Albuquerque", "Santa Fe", "Las Cruces", "Rio Rancho"]],
  NY: ["New York", ["New York City", "Buffalo", "Rochester", "Albany"]],
  NC: ["North Carolina", ["Charlotte", "Raleigh", "Durham", "Greensboro"]],
  ND: ["North Dakota", ["Fargo", "Bismarck", "Grand Forks", "Minot"]],
  OH: ["Ohio", ["Columbus", "Cleveland", "Cincinnati", "Toledo"]],
  OK: ["Oklahoma", ["Oklahoma City", "Tulsa", "Norman", "Lawton"]],
  OR: ["Oregon", ["Portland", "Eugene", "Salem", "Bend"]],
  PA: ["Pennsylvania", ["Philadelphia", "Pittsburgh", "Harrisburg", "Allentown"]],
  PR: ["Puerto Rico", ["San Juan", "Ponce", "Mayagüez", "Bayamón"]],
  RI: ["Rhode Island", ["Providence", "Warwick", "Cranston", "Newport"]],
  SC: ["South Carolina", ["Charleston", "Columbia", "Greenville", "Myrtle Beach"]],
  SD: ["South Dakota", ["Sioux Falls", "Rapid City", "Pierre", "Aberdeen"]],
  TN: ["Tennessee", ["Nashville", "Memphis", "Knoxville", "Chattanooga"]],
  TX: ["Texas", ["Houston", "Dallas", "Austin", "San Antonio"]],
  UT: ["Utah", ["Salt Lake City", "Provo", "Ogden", "St. George"]],
  VT: ["Vermont", ["Burlington", "Montpelier", "Rutland", "Brattleboro"]],
  VA: ["Virginia", ["Richmond", "Virginia Beach", "Norfolk", "Arlington"]],
  WA: ["Washington", ["Seattle", "Spokane", "Tacoma", "Bellevue"]],
  WV: ["West Virginia", ["Charleston", "Huntington", "Morgantown", "Wheeling"]],
  WI: ["Wisconsin", ["Milwaukee", "Madison", "Green Bay", "Kenosha"]],
  WY: ["Wyoming", ["Cheyenne", "Casper", "Laramie", "Jackson"]],
};
type State = { name: string; cities: string[] };
const STATE_NAMES = new Map<string, State>(
  Object.entries(STATES).flatMap(([abbr, [name, cities]]) => [
    [abbr.toLowerCase(), { name, cities }],
    [name.toLowerCase(), { name, cities }],
  ])
);
// Names that already say the state: Washington, DC is its own district, and New York City is unmistakable.
const WHOLE_PLACES: Record<string, string> = {
  dc: "Washington, DC", "washington dc": "Washington, DC", "district of columbia": "Washington, DC", "washington district of columbia": "Washington, DC",
  "new york city": "New York City, New York", nyc: "New York City, New York",
};

/**
 * Checks a typed location has both a city and a state. Returns the place to use, or what's missing.
 * "Oakland, CA", "Oakland CA" and "Oakland, California" all pass; so does a city with a country after a comma, like "London, UK".
 */
function checkPlace(value: string): { place: string } | { missing: "state"; city: string } | { missing: "city"; state: State } {
  let text = value.replace(/\s+/g, " ").replace(/[.,\s]+$/, "").trim();
  // "oakland ca" reads as "Oakland ca" (the state is filled in below). Anything with capitals is left as typed.
  if (text === text.toLowerCase()) text = text.replace(/\b[a-z]/g, (c) => c.toUpperCase()).replace(/, ([A-Z][a-z])$/, (_, c: string) => `, ${c.toUpperCase()}`);
  const [first, ...more] = text.split(",").map((p) => p.trim());
  const second = more.join(", ");
  const stateOf = (t: string) => STATE_NAMES.get(t.toLowerCase().replace(/\./g, ""));
  const whole = WHOLE_PLACES[text.toLowerCase().replace(/[.,]/g, "").replace(/\s+/g, " ")];
  if (whole) return { place: whole };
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
    if (state) return { place: `${parts.slice(0, -n).join(" ")}, ${state.name}` };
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
  // The places to pick from when part of the location is missing, as "City, State". Null while they load.
  const [options, setOptions] = useState<string[] | null>([]);
  // The state already given when only the city is missing: a city typed next gets it added.
  const [stateFor, setStateFor] = useState<State | null>(null);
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
    let checked = checkPlace(value);
    // Only the city was missing: the state given before completes it, unless a whole new place was typed.
    if (stateFor && "missing" in checked && checked.missing === "state") checked = { place: `${checked.city}, ${stateFor.name}` };
    if ("missing" in checked) {
      if (checked.missing === "state") {
        setNeeds("Which state?");
        setStateFor(null);
        setDraft(`${checked.city}, `);
        setOptions(null);
        fetch("/api/places", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ city: checked.city }) })
          .then((r) => (r.ok ? r.json() : { places: [] }))
          .then((j: { places?: string[] }) => setOptions(j.places ?? []))
          .catch(() => setOptions([]));
      } else {
        const { name, cities } = checked.state;
        setNeeds(`Which city in ${name}?`);
        setStateFor(checked.state);
        setDraft("");
        setOptions(cities.map((c) => `${c}, ${name}`));
      }
      return;
    }
    pick(checked.place);
  }

  function pick(p: string) {
    setNeeds(null);
    setOptions([]);
    setStateFor(null);
    goTo(p);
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
                placeholder={place ? "Ask a question about your community" : stateFor ? `Type a city in ${stateFor.name}` : "What's your community? City, State"}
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
                {options?.length === 0 && !stateFor && <span className="font-normal text-ink/75"> Add it after the comma.</span>}
                {options?.length !== 0 && <span className="font-normal text-ink/75"> Pick one or type your own.</span>}
              </p>
            ) : (
              <p id="place-hint" className="-mt-2 text-sm text-ink/75">
                Enter your city and state, like <span className="font-semibold text-ink">Oakland, CA</span>.
              </p>
            ))}
          {!place && needs && options !== null && options.length > 0 && (
            <div className="flex flex-wrap justify-center gap-2">
              {options.map((p) => (
                <button
                  key={p}
                  onClick={() => pick(p)}
                  className="rounded-full bg-sand px-4 py-1.5 text-sm font-medium text-ink/75 hover:bg-lilac hover:text-ink"
                >
                  {p}
                </button>
              ))}
            </div>
          )}
          {!place && needs && options === null && <p className="text-sm text-ink/60">Finding places with that name…</p>}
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
