import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { tavily } from "@tavily/core";
import { z } from "zod";
import {
  createOrg,
  createSignal,
  linkSignalOrgs,
  listOrgs,
  listSignals,
  SF_SLUG,
  signalExists,
  signalsNeedingOrgs,
  type City,
  type Org,
  type Signal,
} from "./db";

// Fable 5.2 is the team default. Set CLAUDE_MODEL (e.g. in .env) to use another model on your machine.
const MODEL = process.env.CLAUDE_MODEL || "claude-fable-5-2";

const placeName = (c: City) => (c.region && c.region !== c.name ? `${c.name}, ${c.region}` : c.name);

const anthropic = new Anthropic();
function tvly() {
  if (!process.env.TAVILY_API_KEY) throw new Error("TAVILY_API_KEY is not set. Add it to .env.local.");
  return tavily({ apiKey: process.env.TAVILY_API_KEY });
}

/** One structured Claude call. Refusals fall back server-side to another model. */
async function claudeJSON<T extends z.ZodType>(schema: T, system: string, user: string, effort: "low" | "medium" = "low") {
  const res = await anthropic.beta.messages.parse({
    model: MODEL,
    max_tokens: 16000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    system,
    messages: [{ role: "user", content: user }],
    output_config: { format: betaZodOutputFormat(schema), effort },
  });
  if (res.stop_reason === "refusal") throw new Error("Claude declined this request.");
  if (!res.parsed_output) throw new Error("Claude returned output that did not match the schema.");
  return res.parsed_output as z.infer<T>;
}

function orgDirectory(orgs: Org[]) {
  return orgs
    .map((o) => `- slug=${o.slug} | ${o.name} | ${o.neighborhood ?? "?"} | focus: ${o.focus_areas.join(", ")}`)
    .join("\n");
}

// ---------------------------------------------------------------------------
// 1. Live refresh: Tavily news search -> Claude triage -> signals + new orgs
// ---------------------------------------------------------------------------

/** Breaking incidents that community orgs respond to. Searched over the last few days only. */
const INCIDENT_ISSUES = [
  "hate crime attack",
  "police shooting or use of force",
  "ICE or federal agents immigration arrest",
  "protest, rally or vigil",
  "eviction or displacement",
  "shooting or violence in the community",
];
const INCIDENT_HOURS = 72;

/** Incident searches for a city, newest news only. */
function incidentQueriesFor(c: City) {
  return INCIDENT_ISSUES.map((issue) => `${placeName(c)} ${issue}`);
}

function queriesFor(c: City) {
  const place = placeName(c);
  const byIssue = [
    `${place} homelessness shelter affordable housing news`,
    `${place} food bank health clinic services news`,
    `${place} schools youth programs funding news`,
    `${place} immigrants seniors community services news`,
  ];
  if (c.slug === SF_SLUG) {
    return [
      "San Francisco nonprofit community organization news",
      "San Francisco Board of Supervisors ordinance nonprofits funding",
      "San Francisco city budget cuts community programs",
      "California bill nonprofits passed legislature",
      "San Francisco community organization launches new program",
      ...byIssue,
    ];
  }
  return [
    `${place} nonprofit community organization news`,
    `${place} ${c.gov_body} nonprofits funding`,
    `${place} budget cuts community programs`,
    `${c.legislature} bill nonprofits`,
    `${place} community organization launches new program`,
    ...byIssue,
  ];
}

const TriageSchema = z.object({
  signals: z.array(
    z.object({
      article_index: z.number().describe("Index of the article in the list given"),
      kind: z.enum(["news", "policy"]).describe("policy = a law, bill, ordinance, budget decision or regulation"),
      title: z.string().describe("Short, plain-language headline"),
      summary: z.string().describe("2 sentences: what happened and why it matters to community orgs"),
      topics: z.array(z.string()).describe("1-4 lowercase topics like housing, food security, youth, hate crimes, police accountability, immigration enforcement"),
      urgency: z.enum(["high", "medium", "low"]).describe("high = funding loss, imminent vote or deadline, service cuts, or an incident from the last few days that people are responding to now"),
      policy_status: z
        .enum(["proposed", "in committee", "passed", "signed", "in effect", "n/a"])
        .describe("n/a for news"),
      impact: z.string().describe("One sentence on what nonprofits or funders should do or watch"),
      related_org_slugs: z.array(z.object({ slug: z.string(), reason: z.string() })),
      new_orgs: z
        .array(
          z.object({
            name: z.string(),
            neighborhood: z.string(),
            mission: z.string(),
            focus_areas: z.array(z.string()),
          })
        )
        .describe(`Community orgs or nonprofits serving the place you cover, named in the article that are NOT in the directory`),
    })
  ),
});

const ARTICLES_PER_BATCH = 20;

/** Two outlets often cover one story; headlines that share most of their words count as the same one. */
function sameStory(a: string, b: string) {
  const words = (s: string) => new Set(plainName(s).split(" ").filter((w) => w.length > 3));
  const [x, y] = [words(a), words(b)];
  const shared = [...x].filter((w) => y.has(w)).length;
  return shared >= 3 && shared / Math.min(x.size, y.size) >= 0.7;
}

export async function refreshFromWeb(city: City) {
  const queries = queriesFor(city);
  const incidentQueries = incidentQueriesFor(city);
  const place = placeName(city);
  const client = tvly();
  const since = new Date(Date.now() - INCIDENT_HOURS * 3600_000);
  const [searches, incidentSearches] = await Promise.all([
    Promise.all(
      queries.map((q) =>
        client.search(q, { topic: "news", timeRange: "month", maxResults: 8, searchDepth: "advanced" }).catch(() => null)
      )
    ),
    Promise.all(
      incidentQueries.map((q) =>
        client
          .search(q, { topic: "news", startDate: since.toISOString().slice(0, 10), maxResults: 5, searchDepth: "advanced" })
          .catch(() => null)
      )
    ),
  ]);
  if ([...searches, ...incidentSearches].every((s) => !s)) throw new Error("Tavily search failed. Try again in a minute.");
  // Incident results older than the window are dropped (dates are per day, so the search alone can let a few through).
  const recentIncidents = incidentSearches
    .flatMap((s) => s?.results ?? [])
    .filter((r) => !r.publishedDate || new Date(r.publishedDate) >= since);
  const seen = new Set<string>();
  const fresh = (r: { url: string }) => {
    if (seen.has(r.url) || signalExists(city.slug, r.url)) return false;
    seen.add(r.url);
    return true;
  };
  // Every article is read (in batches below), incidents first.
  const articles = [...recentIncidents.filter(fresh), ...searches.flatMap((s) => s?.results ?? []).filter(fresh)];

  const searched = queries.length + incidentQueries.length;
  if (!articles.length) return { searched, articles: 0, added: 0, newOrgs: 0 };

  const orgs = listOrgs(city.slug);
  const titles = listSignals({ city: city.slug }).map((s) => s.title);
  const list = (batch: typeof articles) =>
    batch.map((a, i) => `[${i}] ${a.title}\nURL: ${a.url}\nPublished: ${a.publishedDate ?? "unknown"}\n${a.content}`).join("\n\n");

  // Read every article, in batches small enough for Claude to consider each one.
  const batches = Array.from({ length: Math.ceil(articles.length / ARTICLES_PER_BATCH) }, (_, i) =>
    articles.slice(i * ARTICLES_PER_BATCH, (i + 1) * ARTICLES_PER_BATCH)
  );
  const triaged = await Promise.all(
    batches.map(async (batch) => {
      const out = await claudeJSON(
        TriageSchema,
        `You maintain CivicPulse, a live directory of community organizations and nonprofits in ${place}.
You read fresh news found by web search and turn the relevant pieces into "signals" for residents, nonprofits and funders.
Keep only articles that matter to ${place} community organizations, the people they serve, or their funding: local programs, service changes, funding news, and laws or budget decisions (city, county, state or federal) that affect nonprofits.
Also keep recent incidents in ${place} that community organizations respond to: hate crimes and attacks, police or federal agent shootings and use of force, immigration enforcement, protests and vigils, evictions and displacement, and community violence. Describe them neutrally, attribute disputed claims ("police said", "witnesses said"), and include no personal details about victims beyond what the article says.
Skip anything else, including national stories with no local angle.
Link each signal to the 1-3 directory orgs most relevant to it: ones the article names first, then ones that work on that issue in that area (citywide groups count). Say why in the reason.
When several articles cover the same story, keep only the best source. Skip stories already in the feed.
Be factual: use only what the article says.`,
        `Directory:\n${orgDirectory(orgs)}\n\nAlready in the feed:\n${titles.map((t) => `- ${t}`).join("\n") || "(nothing yet)"}\n\nArticles:\n\n${list(batch)}`,
        "medium"
      );
      return out.signals.map((signal) => ({ signal, article: batch[signal.article_index] }));
    })
  );

  let added = 0;
  let newOrgs = 0;
  for (const { signal: s, article: a } of triaged.flat()) {
    if (!a || titles.some((t) => sameStory(t, s.title))) continue;
    titles.push(s.title);
    const links: { orgId: number; reason: string }[] = [];
    for (const r of s.related_org_slugs) {
      const o = orgs.find((x) => x.slug === r.slug);
      if (o) links.push({ orgId: o.id, reason: r.reason });
    }
    for (const n of s.new_orgs) {
      let o = findSameOrg(city, n.name);
      if (!o) {
        o = createOrg({ ...n, city: city.slug, source: "news" });
        newOrgs++;
      }
      links.push({ orgId: o.id, reason: "Named in this article" });
    }
    const id = createSignal({
      city: city.slug,
      kind: s.kind,
      title: s.title,
      summary: s.summary,
      url: a.url,
      source_name: new URL(a.url).hostname.replace(/^www\./, ""),
      published_at: a.publishedDate ? new Date(a.publishedDate).toISOString() : null,
      topics: s.topics,
      urgency: s.urgency,
      policy_status: s.kind === "policy" && s.policy_status !== "n/a" ? s.policy_status : null,
      update_type: null,
      impact: s.impact,
      created_by: "tavily+claude",
      orgLinks: links,
    });
    if (id) added++;
  }
  return { searched, articles: articles.length, added, newOrgs };
}

// ---------------------------------------------------------------------------
// Org links: every story lists the community groups most relevant to it.
// A city's first news is read while its directory is still being built, and
// orgs keep being added later, so stories are linked again once orgs exist.
// ---------------------------------------------------------------------------

const OrgLinkSchema = z.object({
  links: z.array(
    z.object({
      signal_id: z.number(),
      orgs: z
        .array(z.object({ slug: z.string(), reason: z.string().describe("One short sentence on why this group is relevant to the story") }))
        .describe("1-3 directory orgs, most relevant first"),
    })
  ),
});

const SIGNALS_PER_LINK_BATCH = 15;

/** Gives each story with fewer than two linked orgs the most relevant ones from the city's directory. Returns the number of links added. */
export async function linkOrgsToSignals(city: City): Promise<number> {
  const orgs = listOrgs(city.slug);
  const signals = signalsNeedingOrgs(city.slug);
  if (!orgs.length || !signals.length) return 0;
  const place = placeName(city);
  const batches = Array.from({ length: Math.ceil(signals.length / SIGNALS_PER_LINK_BATCH) }, (_, i) =>
    signals.slice(i * SIGNALS_PER_LINK_BATCH, (i + 1) * SIGNALS_PER_LINK_BATCH)
  );
  const results = await Promise.all(
    batches.map((batch) =>
      claudeJSON(
        OrgLinkSchema,
        `You match local news stories in ${place} to the community organizations and nonprofits most relevant to them: groups named in the story, groups that serve the people affected, or groups that respond to or work on that issue in that area. Citywide groups count.
For every story, pick the 1-3 most relevant orgs from the directory, best first, using only slugs from the directory. Leave out government agencies. Skip an org the story already lists. Give a story no orgs only if nothing in the directory relates to it at all.`,
        `Directory:\n${orgDirectory(orgs)}\n\nStories:\n\n${batch
          .map((s) => `id=${s.id} | ${s.title}\nTopics: ${s.topics.join(", ")}\n${s.summary}\nAlready lists: ${s.orgs.map((o) => o.slug).join(", ") || "none"}`)
          .join("\n\n")}`
      ).catch((e) => (console.error("Org linking failed:", e), { links: [] }))
    )
  );
  let added = 0;
  for (const { signal_id, orgs: picks } of results.flatMap((r) => r.links)) {
    const signal = signals.find((s) => s.id === signal_id);
    if (!signal) continue;
    const have = new Set(signal.orgs.map((o) => o.slug));
    const links = picks
      .filter((p) => !have.has(p.slug))
      .map((p) => ({ org: orgs.find((o) => o.slug === p.slug), reason: p.reason }))
      .filter((l): l is { org: Org; reason: string } => !!l.org)
      .slice(0, 3)
      .map((l) => ({ orgId: l.org.id, reason: l.reason }));
    linkSignalOrgs(signal.id, links);
    added += links.length;
  }
  return added;
}

// ---------------------------------------------------------------------------
// Org discovery: web search -> Claude lists the real orgs -> directory.
// News alone only surfaces the few orgs that made headlines this month.
// ---------------------------------------------------------------------------

type WebResult = { title: string; url: string; content: string };

const FoundOrgSchema = z.object({
  name: z.string().describe("The organization's name as written in the results"),
  website: z.string().nullable().describe("Its own official website if the results show it, otherwise null. Never a news, social or listing page"),
  neighborhood: z.string().describe('Neighborhood served, or "Citywide"'),
  mission: z.string().describe("One plain sentence on what it does, from the results"),
  focus_areas: z.array(z.string()).describe("1-4 lowercase topics like homelessness, food security, youth"),
});

const ISSUE_GROUPS = [
  ["homelessness and shelter", "affordable housing and tenant rights", "food pantries and hunger relief"],
  ["youth and education", "health and mental health", "seniors and disability services"],
  ["immigrants and refugees", "jobs and workforce training", "arts, culture and environment"],
  // The groups that respond when something happens: statements, vigils, legal help, safety.
  [
    "civil rights, racial justice and hate crime response",
    "police accountability, legal aid and know-your-rights",
    "victim services and community safety",
    "Asian American, Black, Latino and other cultural community organizations",
  ],
];

const SHARED_HOSTS = /(^|\.)(facebook|instagram|linkedin|x|twitter|youtube|yelp|wikipedia|guidestar|charitynavigator|idealist|eventbrite)\.(com|org)$/;

const plainName = (s: string) =>
  s.toLowerCase().replace(/\([^)]*\)/g, "").replace(/&/g, "and").replace(/\b(the|inc|incorporated)\b/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/** Name reduced to what identifies the org within its city: "Boys & Girls Clubs of Boston" and "Boys and Girls Club" match. */
function nameKey(name: string, city: City) {
  const skip = new Set(["and", "of", "for", "in", "at", "greater", ...plainName(city.name).split(" ")]);
  const words = plainName(name).split(" ").filter((w) => !skip.has(w));
  return words.map((w) => (w.length > 3 ? w.replace(/s$/, "") : w)).join(" ") || plainName(name);
}

/** "JVS" for "Jewish Vocational Services". */
const isAcronymOf = (short: string, long: string) =>
  /^[a-z]{3,6}$/.test(short) && long.includes(" ") && long.split(" ").map((w) => w[0]).join("") === short;

function findSameOrg(city: City, name: string, host: string | null = null) {
  const key = nameKey(name, city);
  return listOrgs(city.slug).find((o) => {
    const k = nameKey(o.name, city);
    return k === key || isAcronymOf(k, key) || isAcronymOf(key, k) || (host !== null && hostOf(o.website) === host);
  });
}

function hostOf(url: string | null) {
  try {
    return url ? new URL(url).hostname.replace(/^www\./, "").toLowerCase() : null;
  } catch {
    return null;
  }
}

const resultsText = (results: WebResult[]) => results.map((r) => `${r.title} ${r.url} ${r.content}`).join(" ");

/** True when the web results actually name the org, so Claude can't add one that isn't there. */
function mentionedIn(name: string, results: WebResult[]) {
  const key = plainName(name);
  return !!key && plainName(resultsText(results)).includes(key);
}

/** The website's host, only if it's the org's own site and appears in the results. */
function trustedHost(website: string | null, results: WebResult[]) {
  const host = hostOf(website);
  if (!host || SHARED_HOSTS.test(host) || !resultsText(results).toLowerCase().includes(host)) return null;
  return host;
}

/** Save an org found on the web, or return the one we already have. Null when the results don't actually mention it. */
function saveFoundOrg(city: City, found: z.infer<typeof FoundOrgSchema>, results: WebResult[]): { org: Org; isNew: boolean } | null {
  if (!mentionedIn(found.name, results)) return null;
  const host = trustedHost(found.website, results);
  const known = findSameOrg(city, found.name, host);
  if (known) return { org: known, isNew: false };
  return { org: createOrg({ ...found, website: host ? found.website : null, city: city.slug, source: "web" }), isNew: true };
}

async function searchAll(queries: string[]): Promise<WebResult[]> {
  const client = tvly();
  const searches = await Promise.all(queries.map((q) => client.search(q.slice(0, 400), { searchDepth: "advanced", maxResults: 10, chunksPerSource: 3 }).catch(() => null)));
  if (searches.every((s) => !s)) throw new Error("Tavily search failed. Try again in a minute.");
  const byUrl = new Map(searches.flatMap((s) => s?.results ?? []).map((r) => [r.url, r]));
  return [...byUrl.values()];
}

const webResultsText = (results: WebResult[]) => results.map((r) => `- ${r.title} (${r.url})\n  ${r.content}`).join("\n");

/** Build a city's directory by searching issue by issue. Returns how many orgs were added. */
export async function discoverOrgs(city: City): Promise<number> {
  const place = placeName(city);
  const groups = await Promise.all(
    ISSUE_GROUPS.map(async (issues) => {
      const results = await searchAll(issues.map((issue) => `nonprofit organizations in ${place} working on ${issue}`));
      const out = await claudeJSON(
        z.object({ orgs: z.array(FoundOrgSchema) }),
        `You build a directory of nonprofits and community organizations serving ${place}. List every distinct one named in the search results, up to 45, including those that only appear in lists.
Leave out government agencies, companies, news outlets, directories, and groups that don't serve ${place}. Use only what the results say.`,
        `Search results:\n${webResultsText(results)}`
      );
      return { results, orgs: out.orgs };
    })
  );
  let added = 0;
  for (const g of groups) for (const o of g.orgs) if (saveFoundOrg(city, o, g.results)?.isNew) added++;
  return added;
}

// ---------------------------------------------------------------------------
// 2. Org posts an update: Claude tags it so it reaches the right funders
// ---------------------------------------------------------------------------

const UpdateTagSchema = z.object({
  title: z.string().describe("Short headline for the feed"),
  update_type: z.enum(["new program", "funding change", "need", "program update", "milestone"]),
  urgency: z.enum(["high", "medium", "low"]).describe("high = funding loss, service cut, or urgent need"),
  topics: z.array(z.string()).describe("1-4 lowercase topics"),
  impact: z.string().describe("One sentence telling funders or partners how they could help"),
});

export async function tagUpdate(org: Org, city: City, text: string) {
  return claudeJSON(
    UpdateTagSchema,
    `You tag updates posted by ${placeName(city)} community organizations so funders and partners can find them. Do not invent facts.`,
    `Organization: ${org.name} (${org.focus_areas.join(", ")})\nUpdate:\n${text}`
  );
}

// ---------------------------------------------------------------------------
// 3. Places: what counts as a city or area
// ---------------------------------------------------------------------------

const PlaceSchema = z.object({
  name: z.string().describe("Common name without the state, e.g. Austin, Cook County"),
  region: z.string().describe("Full state, province or region name, e.g. Texas"),
  country: z.string().describe("Full country name, e.g. United States"),
  gov_body: z.string().describe("The elected local body that passes its laws and budget, e.g. City Council"),
  legislature: z.string().describe("The state, provincial or national legislature above it, e.g. Texas Legislature"),
});

const PLACE_RULES = `Places are real cities, counties or metro areas. Turn a neighborhood into the city it belongs to. Use the most common name, and when the place is already in the known list, copy its name, region and country exactly.
When a name could reasonably mean several places (Springfield, Portland), don't guess: leave place null and offer the likeliest ones as suggestions written like "Springfield, Illinois".`;

const knownPlaces = (cities: City[]) => cities.map((c) => `- ${c.name} | ${c.region} | ${c.country}`).join("\n");

// ---------------------------------------------------------------------------
// 4. Chat: work out the place and the question, follow up if needed, then answer
// ---------------------------------------------------------------------------

export type ChatMessage = { role: "user" | "assistant"; text: string; followUp?: boolean };

const PlanSchema = z.object({
  place: PlaceSchema.nullable().describe("The place this conversation is about now, or null if unknown or ambiguous"),
  next: z.enum(["follow_up", "answer"]),
  follow_up: z.string().describe("One short, friendly question. Empty when next is answer"),
  suggestions: z.array(z.string()).describe("2-4 short replies the person could tap to answer the follow-up. Empty when next is answer"),
  searches: z.array(z.string()).describe("1-3 web searches that would answer the question, each naming the place. If they want to find or support organizations, make at least two of them look for nonprofits on that issue, worded differently, e.g. 'homeless shelters and nonprofits in Boston' and 'list of homelessness organizations Boston Massachusetts'. Empty when next is follow_up"),
  question: z.string().describe("Everything the person wants to know so far, as one standalone question including any neighborhood, issue or role they gave, and any limits such as \"only policy\" or \"just urgent\""),
});

export async function planChat(messages: ChatMessage[], currentPlace: string, cities: City[]) {
  return claudeJSON(
    PlanSchema,
    `You run the chat bar of CivicPulse, a live directory of community organizations, the news and policy affecting them, and what they need. People are residents, nonprofits and funders.
Decide what happens next in the conversation.
1. A city or area is required. Take it from the conversation, or else from the city page they are on. If the latest message names a different place, the message wins. If you have no place, next is follow_up: ask only for the city or area, in a way that acknowledges what they asked. Suggest only real place names, never replies like "somewhere else".
2. ${PLACE_RULES}
3. Once the place is known, ask a follow-up when the answer would really change what you'd look up: the issue, the neighborhood, or whether they want to fund, volunteer, get help or track policy. If they gave only a place, ask what they want to know about it. Ask one thing at a time and never re-ask something they answered.
4. If the request is already specific, or they say they don't mind, next is answer.`,
    `Known places:\n${knownPlaces(cities)}\n\nCity page the person is on: ${currentPlace || "(none)"}\n\nConversation:\n${messages
      .map((m) => `${m.role === "user" ? "Person" : "CivicPulse"}: ${m.text}`)
      .join("\n")}`
  );
}

const AnswerSchema = z.object({
  answer: z.string().describe("A short answer in plain language, 1-3 paragraphs, no markdown"),
  signal_ids: z.array(z.number()).describe("Up to 6 ids of the recent signals that best match the question, best first"),
  related_signal_ids: z
    .array(z.number())
    .describe("Every id of the recent signals related to the question or its topic, most relevant first, including the ones in signal_ids. Empty if none relate"),
  recommended_orgs: z.array(z.object({ slug: z.string(), why: z.string() })).describe("Directory orgs that fit the question"),
  found_orgs: z
    .array(FoundOrgSchema.extend({ why: z.string().describe("A few words on how it fits the question") }))
    .describe("Orgs in the web results that fit the question and are NOT in the directory. When the person is looking for organizations, include every one that fits, up to 25. Otherwise empty"),
  sources: z.array(z.object({ title: z.string(), url: z.string() })),
  suggestions: z.array(z.string()).describe("2-3 short next questions the person might ask"),
});

/** Answer a chat question. With save: false (a city over the daily limit) nothing is written: orgs found on the web are listed but not added. */
export async function answerQuestion(city: City, question: string, searches: string[], { save = true } = {}) {
  const place = placeName(city);
  const results = await searchAll(searches.length ? searches.slice(0, 3) : [`${place} ${question}`]);
  const orgs = save ? listOrgs(city.slug) : [];
  const signals = save ? listSignals({ city: city.slug, limit: 60 }) : [];
  const signalText = signals
    .map((s) => `- id=${s.id} [${s.kind}/${s.urgency}] ${s.title}: ${s.summary} (topics: ${s.topics.join(", ")}; orgs: ${s.orgs.map((o) => o.slug).join(", ") || "none"})`)
    .join("\n");
  const out = await claudeJSON(
    AnswerSchema,
    `You answer questions for residents, nonprofits and funders in ${place}. Use the directory and signals below first, and the web results to fill gaps.
If the person asks to see or narrow down signals or organizations, pick the matching ones and keep the answer to a sentence or two. Treat limits like "only policy" or "just urgent" strictly: each signal's [kind/urgency] must match. Recommend directory orgs only by slug from the directory, and put other fitting orgs from the web results in found_orgs. The directory is a partial list, so never suggest it is everyone working on an issue. Directory and found orgs are shown together as one list under your answer, so never describe them as separate groups, and summarize instead of describing each one. Leave out government agencies, and groups that don't serve the place, from found_orgs. Cite web sources you used.
Start with the answer itself. The reader doesn't know how this app works, so never mention CivicPulse, signals, the directory, search or web results, or say what any of them has or lacks. Where something is uncertain, old or only one person's claim, say that about the fact itself, e.g. "The shelter's hours may have changed, so call first" or "according to the city's website".`,
    `Question: ${question}\n\nDirectory:\n${orgDirectory(orgs) || "(empty so far)"}\n\nRecent signals:\n${signalText || "(none yet)"}\n\nLive web results (Tavily):\n${webResultsText(results)}`
  );
  const fits = new Map<string, { slug: string; name: string; why: string; website?: string | null }>();
  for (const r of out.recommended_orgs) {
    const o = orgs.find((x) => x.slug === r.slug);
    if (o) fits.set(o.slug, { slug: o.slug, name: o.name, why: r.why });
  }
  let newOrgs = 0;
  for (const { why, ...found } of out.found_orgs) {
    if (!save) {
      if (mentionedIn(found.name, results)) fits.set(`web:${found.name}`, { slug: "", name: found.name, why, website: trustedHost(found.website, results) ? found.website : null });
      continue;
    }
    const saved = saveFoundOrg(city, found, results);
    if (!saved) continue;
    if (saved.isNew) newOrgs++;
    if (!fits.has(saved.org.slug)) fits.set(saved.org.slug, { slug: saved.org.slug, name: saved.org.name, why });
  }
  const urls = new Set(results.map((r) => r.url));
  return {
    answer: out.answer,
    suggestions: out.suggestions.slice(0, 3),
    signals: out.signal_ids.map((id) => signals.find((s) => s.id === id)).filter((s): s is Signal => !!s).slice(0, 6),
    // The city page lists these first, in this order. signal_ids lead, in case the full list leaves one out.
    relatedIds: [...new Set([...out.signal_ids, ...out.related_signal_ids])].filter((id) => signals.some((s) => s.id === id)),
    // False when the city had no stories yet (its first search runs after this answer): the page matches them later.
    matched: signals.length > 0,
    orgs: [...fits.values()],
    newOrgs,
    sources: out.sources.filter((s) => urls.has(s.url)),
  };
}

const MatchSchema = AnswerSchema.pick({ signal_ids: true, related_signal_ids: true });

/**
 * Which of a city's stories relate to a question already answered. Used when the answer came before the city's first news
 * search, so it couldn't pick any.
 */
export async function matchSignals(city: City, question: string, answer: string) {
  const signals = listSignals({ city: city.slug, limit: 60 });
  if (!signals.length) return { signals: [], relatedIds: [] };
  const out = await claudeJSON(
    MatchSchema,
    `Someone in ${placeName(city)} asked a question and got the answer below. Pick the recent signals (news stories) that relate to the question or its topic.`,
    `Question: ${question}\n\nAnswer: ${answer}\n\nRecent signals:\n${signals
      .map((s) => `- id=${s.id} [${s.kind}/${s.urgency}] ${s.title}: ${s.summary} (topics: ${s.topics.join(", ")})`)
      .join("\n")}`
  );
  return {
    signals: out.signal_ids.map((id) => signals.find((s) => s.id === id)).filter((s): s is Signal => !!s).slice(0, 6),
    relatedIds: [...new Set([...out.signal_ids, ...out.related_signal_ids])].filter((id) => signals.some((s) => s.id === id)),
  };
}

const PlaceCheckSchema = z.object({
  status: z
    .enum(["ok", "misspelled", "needs_state", "needs_city", "outside_us", "not_found"])
    .describe(
      "Only places in the United States count (DC and Puerto Rico included). " +
        "ok: a real US city, town or community in the state given, spelled right (capitals, abbreviations and common nicknames like NYC are fine). " +
        "misspelled: the city or the state is misspelled, or the city isn't in that state, but a real US place is clearly meant. " +
        "needs_state: a real US city with no state (if the name is also a well-known city abroad, still needs_state). needs_city: only a US state. " +
        "outside_us: clearly a place outside the US, like a foreign city, country or province. not_found: not a real place, or can't tell what was meant"
    ),
  place: z
    .string()
    .describe('For ok: the place written properly, as "City, State" with the full state name. For needs_city: the state, spelled right. Otherwise empty'),
  suggestions: z
    .array(z.string())
    .describe(
      'For misspelled, needs_state and not_found: up to 4 real US places the person most likely meant, as "City, State", best guess first (empty if no real place is close). Otherwise empty'
    ),
});

/** Whether a typed location is a real place, and if not, what's wrong and what was probably meant. */
export async function checkPlace(text: string) {
  const out = await claudeJSON(
    PlaceCheckSchema,
    "Someone typed where they live, ideally as City, State. This app covers US places only. Decide whether it is a real US place, spelled right, in the state given. Never invent a place, and never call a misspelled or mismatched place ok.",
    `Typed: ${text}`
  );
  return { status: out.status, place: out.place.trim(), suggestions: out.suggestions.slice(0, 4) };
}
