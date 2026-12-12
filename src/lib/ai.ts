import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { tavily } from "@tavily/core";
import { z } from "zod";
import {
  createOrg,
  createSignal,
  findOrgByName,
  listOrgs,
  signalExists,
  type Org,
} from "./db";

const MODEL = "claude-fable-5-2";
export const CITY = process.env.CIVICPULSE_CITY ?? "San Francisco";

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

const QUERIES = [
  `${CITY} nonprofit community organization news`,
  `${CITY} Board of Supervisors ordinance nonprofits funding`,
  `${CITY} city budget cuts community programs`,
  `California bill nonprofits passed legislature`,
  `${CITY} community organization launches new program`,
];

const TriageSchema = z.object({
  signals: z.array(
    z.object({
      article_index: z.number().describe("Index of the article in the list given"),
      kind: z.enum(["news", "policy"]).describe("policy = a law, bill, ordinance, budget decision or regulation"),
      title: z.string().describe("Short, plain-language headline"),
      summary: z.string().describe("2 sentences: what happened and why it matters to community orgs"),
      topics: z.array(z.string()).describe("1-4 lowercase topics like housing, food security, youth"),
      urgency: z.enum(["high", "medium", "low"]).describe("high = funding loss, imminent vote or deadline, or service cuts"),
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
        .describe(`Community orgs or nonprofits in ${CITY} named in the article that are NOT in the directory`),
    })
  ),
});

export async function refreshFromWeb() {
  const client = tvly();
  const searches = await Promise.all(
    QUERIES.map((q) =>
      client.search(q, { topic: "news", timeRange: "month", maxResults: 6, searchDepth: "advanced" }).catch(() => null)
    )
  );
  const seen = new Set<string>();
  const articles = searches
    .flatMap((s) => s?.results ?? [])
    .filter((r) => {
      if (seen.has(r.url) || signalExists(r.url)) return false;
      seen.add(r.url);
      return true;
    })
    .slice(0, 20);

  if (!articles.length) return { searched: QUERIES.length, articles: 0, added: 0, newOrgs: 0 };

  const orgs = listOrgs();
  const list = articles
    .map((a, i) => `[${i}] ${a.title}\nURL: ${a.url}\nPublished: ${a.publishedDate ?? "unknown"}\n${a.content}`)
    .join("\n\n");

  const out = await claudeJSON(
    TriageSchema,
    `You maintain CivicPulse, a live directory of community organizations and nonprofits in ${CITY}.
You read fresh news found by web search and turn the relevant pieces into "signals" for residents, nonprofits and funders.
Keep only articles that matter to ${CITY} community organizations, the people they serve, or their funding: local programs, service changes, funding news, and laws or budget decisions (city, county, state or federal) that affect nonprofits. Skip anything else, including national stories with no local angle.
Link a signal to a directory org only when the article names it or the org clearly works on that issue in that neighborhood; say why in the reason.
Be factual: use only what the article says.`,
    `Directory:\n${orgDirectory(orgs)}\n\nArticles:\n\n${list}`,
    "medium"
  );

  let added = 0;
  let newOrgs = 0;
  for (const s of out.signals) {
    const a = articles[s.article_index];
    if (!a) continue;
    const links: { orgId: number; reason: string }[] = [];
    for (const r of s.related_org_slugs) {
      const o = orgs.find((x) => x.slug === r.slug);
      if (o) links.push({ orgId: o.id, reason: r.reason });
    }
    for (const n of s.new_orgs) {
      let o = findOrgByName(n.name);
      if (!o) {
        o = createOrg({ ...n, source: "news" });
        newOrgs++;
      }
      links.push({ orgId: o.id, reason: "Named in this article" });
    }
    const id = createSignal({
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
  return { searched: QUERIES.length, articles: articles.length, added, newOrgs };
}

// ---------------------------------------------------------------------------
// 2. Org profile from a website: Tavily extract -> Claude profile
// ---------------------------------------------------------------------------

export const ProfileSchema = z.object({
  name: z.string(),
  neighborhood: z.string().describe(`${CITY} neighborhood served, or "Citywide"`),
  mission: z.string().describe("One or two plain sentences"),
  focus_areas: z.array(z.string()).describe("2-5 lowercase focus areas"),
  programs: z.array(z.string()).describe("Up to 5 current programs, short names"),
  needs: z.array(z.string()).describe("Asks the site states: volunteers, donations, partners, space, etc. Empty if none stated"),
});

export async function profileFromWebsite(url: string) {
  const res = await tvly().extract([url], { extractDepth: "advanced", format: "markdown" });
  const page = res.results[0];
  if (!page) throw new Error("Tavily couldn't open that website. Check the address (try copying it from your browser) and try again.");
  const profile = await claudeJSON(
    ProfileSchema,
    `You turn a community organization's website into a short directory profile for CivicPulse ${CITY}. Use only what the page says.`,
    `URL: ${url}\nTitle: ${page.title ?? ""}\n\n${page.rawContent.slice(0, 60000)}`
  );
  return { ...profile, website: url };
}

// ---------------------------------------------------------------------------
// 3. Org posts an update: Claude tags it so it reaches the right funders
// ---------------------------------------------------------------------------

const UpdateTagSchema = z.object({
  title: z.string().describe("Short headline for the feed"),
  update_type: z.enum(["new program", "funding change", "need", "program update", "milestone"]),
  urgency: z.enum(["high", "medium", "low"]).describe("high = funding loss, service cut, or urgent need"),
  topics: z.array(z.string()).describe("1-4 lowercase topics"),
  impact: z.string().describe("One sentence telling funders or partners how they could help"),
});

export async function tagUpdate(org: Org, text: string) {
  return claudeJSON(
    UpdateTagSchema,
    `You tag updates posted by ${CITY} community organizations so funders and partners can find them. Do not invent facts.`,
    `Organization: ${org.name} (${org.focus_areas.join(", ")})\nUpdate:\n${text}`
  );
}

// ---------------------------------------------------------------------------
// 4. Funder Q&A: Tavily live research + our directory -> Claude brief
// ---------------------------------------------------------------------------

const BriefSchema = z.object({
  answer: z.string().describe("A short brief, 2-4 paragraphs, plain language"),
  recommended_orgs: z.array(z.object({ slug: z.string(), why: z.string() })),
  sources: z.array(z.object({ title: z.string(), url: z.string() })),
});

export async function funderBrief(question: string, signalsContext: string) {
  const web = await tvly().search(`${CITY} ${question}`, {
    searchDepth: "advanced",
    maxResults: 8,
    includeAnswer: true,
  });
  const orgs = listOrgs();
  const webText = web.results.map((r) => `- ${r.title} (${r.url})\n  ${r.content}`).join("\n");
  const out = await claudeJSON(
    BriefSchema,
    `You advise funders and philanthropies in ${CITY}. Answer from the CivicPulse directory and signals first, using live web results to fill gaps.
Recommend directory orgs only by slug from the directory. Cite web sources you used. Say plainly when the evidence is thin.`,
    `Question: ${question}\n\nDirectory:\n${orgDirectory(orgs)}\n\nRecent signals:\n${signalsContext}\n\nLive web results (Tavily):\n${webText}`,
    "medium"
  );
  return {
    ...out,
    recommended_orgs: out.recommended_orgs.filter((r) => orgs.some((o) => o.slug === r.slug)),
  };
}
