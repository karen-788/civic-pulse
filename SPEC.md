# CivicPulse: Event Response Spec

**Status:** Draft v3 · Dec 16, 2026 · Owner: Karen
**Code checked against:** Surbhit's commit `0c8ad4d` ("Support any city through a chat bar, with SF extras") on branch `any-city-chat`, pushed Dec 16. Not yet merged into `main`.
**Ground rules:** Karen's thesis (section 1) decides what the product does and what comes first. Surbhit's styling and UI choices stay. Where his code and the thesis point different ways, it's listed in section 4b for Karen to decide.

---

## 1. Summary

When something happens (an attack, a shooting, a new policy, a budget cut), people want to help, and they don't know who to support. CivicPulse becomes a **living database of community organizations, organized around the events that affect people**. For any incident or policy change, it shows:

1. **What happened**, summarized neutrally, with sources
2. **Who's responding**: which orgs released statements, action plans or policy proposals, or are giving direct support, each with proof
3. **How you can help**: donate, show up, speak up, volunteer, learn

**It works for any city.** Anyone can pick their city (or let the app detect it) and see the pressing news there, the orgs responding, and how to help. The directory isn't hand-built city by city: the first search in a new city pulls that city's news and discovers its orgs from the live web, and the database grows from there.

**Where the code is (Dec 16):** Surbhit's branch already covers any city through a chat bar, builds each city's org directory from the web, and keeps SF's extras. It's still organized around news articles ("signals") and orgs. This spec adds the **event layer** and the **public "how can I help" experience** on top of that, without redoing his any-city and chat work.

## 2. Problem

- After a high-profile incident, people search "how to help" and find scattered news articles, social posts and unverified fundraisers.
- The orgs doing the work (ethnic community groups, legal aid, police accountability, victim services) are often small, publish in their own channels and languages, and don't rank in search.
- Existing directories are static. They can't say "this org issued a statement yesterday and is holding a vigil Saturday."

## 3. Users

| User | Need | Priority |
|---|---|---|
| **Responder** (member of the public) | "Something happened and I care. Who's working on it and what can I do right now?" | Primary |
| **Community org** | Be found when its issue is in the news, and turn attention into donations, volunteers and turnout | Primary |
| **Funder / donor advisor** | Spot urgent needs and the orgs best placed to meet them (existing "For funders" lens) | Secondary |
| **Journalist / official** | See which groups represent the affected community and what they're asking for | Later |

## 4. Working decisions (change if needed)

These were open questions. The spec assumes the defaults below. Each one is easy to change.

| Question | Default in this spec |
|---|---|
| Main user: public or funders? | **Public first.** The funder lens stays as a secondary view. |
| SF's role | **Every feature must work in every city. SF gets extras on top**, because it's home base: a curated, verified org list, neighborhood-level detail, and Board of Supervisors and city budget tracking (see "Enhanced cities" in F0). Nothing in the core experience can depend on those extras. |
| Geography | **Any city, starting in the US.** Users name their city in the chat (built), and the app can also offer browser location (not built). A new city's events and orgs are discovered live on the first search. An event anywhere links to orgs at the scene, national orgs, and orgs in the user's own city working on the same issue. (Outside the US is Phase 2: jurisdiction and officials work differently. The code already accepts places outside the US through the chat, so for now those get the core experience with a "limited coverage" note. Since Dec 20 the landing page accepts US places only and says so.) |
| Search vs. chat | **The chat bar is the search** (Surbhit's choice, kept). Every feature below that says "search" means the chat. |
| Design | **Surbhit's styling is the design system:** EB Garamond for headings, Figtree for text, cream / sand / forest green / lilac, with amber and coral accents (`src/app/globals.css`). New screens (event pages, help panel) use the same tokens and components. |
| Individual victim fundraisers | **Not in Phase 1.** Phase 2 adds them only when verified (see F8). |
| "Speak up" tool | **Point to who has jurisdiction and how to contact them**, plus an optional draft message the user edits before sending themselves. CivicPulse never sends anything. |

## 4b. Where the code stands vs. this spec

### Built in Surbhit's branch (kept)
| What | How it works in the code |
|---|---|
| **Any city** | A `cities` table (`slug`, `name`, `region`, `country`, `gov_body`, `legislature`, `refreshed_at`, `discovered_at`). Orgs and signals carry a `city`. Old data migrates to SF automatically. City links look like `/?city=austin-texas`. |
| **Chat bar** | Replaces the search box, manual filters and funder Q&A. It works out the city (required, asks if missing), asks up to 2 follow-ups when they'd change the answer (issue, neighborhood, or whether you want to fund, volunteer, get help or track policy), then answers with matching signals, orgs and cited sources. Orgs it finds on the web are added to the directory. (`src/components/ChatBar.tsx`, `src/app/api/chat/route.ts`, `planChat` / `answerQuestion` in `src/lib/ai.ts`) |
| **Directory builder** | A city's first refresh runs web searches across nine issue areas in three groups: homelessness, housing and tenants, food; youth, health, seniors and disability; immigrants and refugees, jobs, arts and environment. Claude lists the nonprofits found and adds them (`discoverOrgs`). |
| **City news feed** | Five general searches per city (nonprofit news, local government funding, budget cuts, state bills, new programs), news from the past month. Claude sorts each article into news or policy, with urgency, topics and linked orgs (`refreshFromWeb`). A new city's first refresh runs automatically. |
| **SF extras** | Hand-written SF searches, the starter org list, and the Policy tracker (SF only). |
| **Cost guard** | No cap on new cities: every city works. `NEW_CITIES_PER_DAY` can set one as an emergency brake (off by default). A Fly volume keeps the database between deploys. |
| **Styling** | EB Garamond + Figtree, cream / green / lilac palette. |
| **Removed** | "Add your org" (paste a URL to create a profile) and the funder Q&A box. "Post an update" stays. |

### Feature status
| Feature | Status |
|---|---|
| F0 Your city | **Mostly built.** City via chat, auto first refresh, SF extras, incident searches, civil rights directory group, answers even over the city cap. Missing: browser location, neighborhood lists. |
| F1 Event pages | **Not built.** The feed shows single articles. Nothing groups them into events. |
| F2 Who's responding | **Partly built.** Articles link to orgs with a one-line reason. No response types, quotes or evidence rule. |
| F3 How can I help | **Not built.** The chat asks whether you want to fund, volunteer or get help, but there's no actions panel. |
| F4 Search | **Built as the chat.** Needs events and actions in its answers once F1 and F3 exist. |
| F5 Near you | **Not built.** The chat answers for one city at a time. |
| F6 Follow and alerts | Not built |
| F7 Org response tool | **At risk.** "Add your org" was removed. "Post an update" remains to build on. |
| F8 Trust and safety | **Partly.** The chat cites sources, only shows sources it actually searched, and says when evidence is thin. No evidence-before-badge rule, accounts split or reporting yet. |
| F9 Multilingual | Not built |

### Where the code and the thesis differed

Karen decided Dec 16: build 1, 2 and 4 (done, below). 3 is still open. 5 needs no change.

1. **What the feed watches.** The thesis is about incidents and breaking policy (attacks, shootings, enforcement actions, hate crimes). The code's searches are about nonprofit news, funding and budgets over the past month, so neither scenario A nor B would show up in a city feed today. **Proposed:** add incident searches (hate crime, police or agent shooting, immigration enforcement, protest, eviction, and so on) from the last 72 hours to `queriesFor`, alongside his.
   **✅ Done Dec 16.** Each refresh now also runs six incident searches for the city (hate crime, police shooting or use of force, ICE or federal agent arrests, protests and vigils, eviction and displacement, community violence), limited to the last 72 hours, in `incidentQueriesFor` in `src/lib/ai.ts`. Incidents get their own share of the article list so nonprofit news can't crowd them out. Claude keeps them, describes them neutrally, attributes disputed claims and adds no personal details about victims. Tested on Oakland: the first refresh picked up a shooting, ICE arrest testimony, and Oakland rallies after the NYC subway attack.
2. **Which issues the directory looks for.** The nine issue areas are services (housing, food, health…). Civil rights, Asian American and other ethnic community groups, police accountability, legal aid and victim services are missing, and those are the orgs that respond to incidents. **Proposed:** add a fourth issue group.
   **✅ Done Dec 16.** A fourth group searches civil rights, racial justice and hate crime response; police accountability, legal aid and know-your-rights; victim services and community safety; and Asian American, Black, Latino and other cultural community organizations. Tested on Oakland: 33 of 168 orgs found were in these areas (Stop AAPI Hate, Asian Pacific Islander Legal Outreach, East Bay Community Law Center and others).
3. **"Add your org" removed.** The thesis needs orgs to post their own responses (F7) and to add themselves where the web is thin (small cities). **Proposed:** bring back a self-serve path as part of F7, styled like his UI. "Post an update" already exists to build on.
4. **New-city cap.** 20 new cities a day protects costs, but the thesis says every city must work. **Proposed:** keep the cap for *saving* cities, but when it's hit, still answer the question from a live search without adding the city, instead of returning an error.
   **Update Dec 20:** the cap is now off by default, so every city is saved and gets its Pulse and Organizations pages. `NEW_CITIES_PER_DAY` turns it back on.
   **✅ Done Dec 16.** When the limit is reached, the chat still answers from a live search. Nothing is saved: no city, no orgs. Orgs in the answer link to their own websites (when the results confirm the site) instead of CivicPulse profiles, and the answer ends with a note that the city isn't saved yet. (`CityLimitError` and `unsavedCity` in `src/lib/db.ts`, `answerQuestion(..., { save: false })`.) Tested with the limit set to 0: a Tucson question got a full answer, and nothing was written to the database.
5. **Funder Q&A removed.** Fine under the thesis (public first). Funders can use the chat, and the For funders page keeps urgent signals and posted needs.

## 5. Example scenarios

These two scenarios are the acceptance tests for the whole product. Facts about real incidents always come from sources at runtime and are never hard-coded.

### Scenario A: Anti-Asian attack in another city
A person in Chicago reads about a violent attack on an Asian American person on a New York subway platform. They ask the chat **"support Asian American orgs after subway attack."**

They should see:
- An **event page** with a neutral summary, a timeline and sources
- Tags: *Asian American safety, hate crimes, transit safety*
- **Who's responding:** NYC and national Asian American orgs that issued statements (with quotes and links), orgs announcing safety escort programs or rallies, and any policy proposals (such as transit safety funding or hate crime legislation)
- **Near you:** Chicago orgs working on Asian American safety (such as community safety patrols and victim services), labeled *related work* unless they actually responded
- **How to help:** donate to responding orgs, upcoming events, volunteer roles (such as escort programs), and in-language resources

### Scenario B: Shooting by a federal agent in your own city
A woman is shot by a federal immigration or border agent during a road rage incident in SF's Sunset District. A San Francisco resident opens CivicPulse and asks the chat **"how do I support her"** or **"stop police violence Sunset."** The same flow has to work for a resident of any other city searching about an incident there.

They should see:
- An **event page** that clearly separates the **official account** from **witness and family accounts**, and marks what is still unconfirmed
- Tags: *police and agent accountability, immigration enforcement, gun violence, Sunset District*
- **Who's responding:** police accountability groups, immigrant rights orgs, legal aid, local neighborhood groups, and any statements from local officials
- **How to help:** support for the victim and family (only through verified channels), vigils and community meetings, the bodies with jurisdiction (federal agents answer to different oversight than SFPD, and the page should say which), and know-your-rights resources

### Scenario C: A city CivicPulse has never seen
A resident of Tucson opens CivicPulse for the first time. No one has searched Tucson before, and the directory has no Tucson orgs. They name their city in the chat and see **"Happening in Tucson"** within about a minute: the week's pressing local events, with responding orgs discovered from the web. Their searches work the same as in SF.

## 6. Features

Priority: **P0** = needed for the demo, **P1** = needed for a real launch, **P2** = later.

### F0. Your city · P0

**User story:** As anyone, I want to see the pressing news and responding orgs in my own city, wherever I live.

**Requirements**
- The chat asks for the city when it's missing and remembers it in the link (`/?city=…`). **Built.** Add: an option to use browser location (P1).
- The city home ("What's changing in [city]", **built** as a feed of signals) becomes **Happening in [city]**: current events ranked by how recent, how much coverage, and how urgent they are, plus the city's most active orgs
- Neighborhood filters where sources mention neighborhoods
- Works for any US city, including one with no data yet (cold start, below)

**Cold start: a city with no data**
1. On first visit, run a live city sweep. **Built today:** the automatic first refresh (5 general searches, past month) plus the directory builder (nine service issue areas). **Built Dec 16:** six incident searches over the last 72 hours, and a civil rights / community safety issue group in the directory builder. **Still to add:** more incident issues (school closures and so on) as they come up
2. Claude groups the results into events (F1), the same as everywhere else
3. For the top events, run response discovery (F2), which finds and adds that city's orgs to the directory
4. Show a progress state ("Reading the news in Tucson…") and fill events in as they're ready, instead of making the user wait for everything
5. Cache the sweep. Repeat visits within 30 minutes reuse it.

**Keeping cities fresh**
- **Active cities** (any follower, or a visit in the last 7 days) get scheduled sweeps every 30 to 60 minutes
- **Inactive cities** are swept on demand only, when someone visits
- Big breaking events in any city with national coverage are picked up by a national sweep (F1) whether or not anyone follows that city

**Enhanced cities (SF first)**

Every city gets the full core experience from live discovery. An **enhanced city** adds layers on top. SF is the first enhanced city, and others can follow when there's a local partner.

| Layer | Every city | Enhanced city (SF) |
|---|---|---|
| Events, responses, actions, search | ✓ (live discovery) | ✓ |
| Org directory | Auto-discovered from the web | Plus a curated, verified list (the existing seed, grown to 100+ orgs) |
| Neighborhoods | Taken from news text when mentioned | Full neighborhood list and boundaries (Sunset, Tenderloin, Mission, …) for filters and "near you" |
| Local government | Generic: "city council", "mayor" searches | Board of Supervisors agendas and votes, city budget, Sacramento bills (the existing Policy tracker) |
| Officials for "Speak up" | Found by search for the city | Supervisor by district, plus state and federal reps |
| Sources | General news search | Plus a priority list of local outlets and community-language media |
| Org partners | Self-serve (F7) | Partner orgs onboarded directly |

Adding an enhanced city means adding config (neighborhoods, government sources, priority outlets, curated orgs), not new code. Today SF's extras are coded with `if (c.slug === SF_SLUG)` checks. Moving them into per-city config is a P1 cleanup.

**Acceptance criteria**
- A first visit to a city with no data shows at least one sourced event within 60 seconds
- The directory gains orgs for that city as a result, marked *auto-discovered, unverified*
- Every P0 feature passes its acceptance criteria in a non-enhanced city (test with at least three: one large, one mid-sized, one small)

### F1. Event pages · P0

**User story:** As a responder, I want one page per incident or policy change so I understand what happened without reading ten articles.

**Requirements**
- Title, location (city and neighborhood), date, status (*developing* / *ongoing* / *resolved*)
- A neutral summary of 3 to 5 sentences, regenerated when new sources arrive
- A timeline of key developments, each linked to a source
- Issue tags and affected communities
- An "Accounts" block when sources disagree: *Official*, *Witness / family*, *Unconfirmed*
- All sources listed with outlet and date

**Pipeline**
1. Tavily `search` (topic: news, last 72 hours) runs over issue queries ("hate crime", "police shooting", "ICE", "CBP", "eviction", "budget cut") in two ways: a **national sweep** for nationally covered events, and **city sweeps** combining the issues with a city's name and neighborhoods (see F0 for which cities and how often)
2. Claude groups articles about the same incident into one event (new event or attach to an existing one), using location, date, people involved and description
3. Claude writes the summary, timeline, tags and the accounts split, citing each claim to a source

**Acceptance criteria**
- Five articles about the same incident produce **one** event, not five
- Every sentence in the summary traces back to at least one source link
- No victim personal details appear beyond what credible outlets have published

### F2. "Who's responding" · P0

**User story:** As a responder, I want to see which orgs actually responded, and how, so I support groups that are doing the work.

**Response types**

| Badge | Meaning | Evidence required |
|---|---|---|
| 📣 Statement | Released a public statement | Link to statement, post or press quote |
| 🗺 Action | Vigil, rally, town hall, safety escorts, hotline | Link to event or announcement |
| 📜 Policy | Proposed, backed or opposed a policy or bill in response | Link to proposal, letter or testimony |
| 🤝 Direct support | Helping the victim, family or affected community | Link from the org, family or credible press |
| 🔎 Related work | Works on this issue but no response found | Org profile only, always labeled as inferred |

**Requirements**
- Each org card shows its badges, a short quote (under 25 words) from its response, the date, and the source link
- Sorted by: directly involved, then responded, then related work. Within each group, most recent first.
- Grouped by **At the scene** (orgs in the event's city), **National**, and **Near you** (the user's own city, when it differs from the event's)
- Orgs discovered in responses that aren't in the directory are added automatically, marked *auto-discovered, unverified*

**Pipeline**
1. For each event, Tavily `search` for "[event keywords] statement", "vigil", "rally", "response" on news and the web
2. Tavily `extract` on directory orgs' press or news pages, plus newly found org pages
3. Claude assigns badges, pulls the quote, and checks the response is about *this* event (not a similar earlier one)

**Acceptance criteria**
- No org gets a Statement, Action, Policy or Direct support badge without a working source link
- An org that commented on a *different* incident is not linked to this one

### F3. "How can I help" panel · P0

**User story:** As a responder, I want concrete things I can do today.

**Sections**
- **Donate:** to responding orgs (links to their own donation pages). Victim funds arrive in Phase 2, verified only.
- **Show up:** upcoming events with date, time, place and organizer, plus a calendar link
- **Speak up:** who has jurisdiction (city, state or federal, and which agency or oversight body), elected officials for the location, contact links, and an optional draft message
- **Volunteer:** open roles pulled from responding orgs
- **Learn:** know-your-rights guides, explainers and in-language resources published by the orgs

**Requirements**
- Every action links to the org's or official's own page. CivicPulse handles no money and sends no messages.
- Past events are hidden automatically
- The draft message is editable, never sent by CivicPulse, and written in the user's words

**Acceptance criteria**
- For Scenario B, "Speak up" correctly names federal oversight (not SFPD's) when the agent is federal

### F4. Ask in plain words (the chat bar) · P0

**User story:** As a responder, I want to type what I care about in plain words and get events, orgs and actions together.

**Built (Surbhit):** the chat bar handles city detection, up to 2 follow-ups, and answers with signals, orgs and cited sources, adding new orgs it finds.

**To add**
- Accept event-driven questions like "how do I support her", "police brutality Sunset", "help Asian elders after attack"
- Answers lead with the matching **event**, then responding orgs (with response types), then related orgs, then **actions**
- Vague questions ("how do I support her") use recent events in the city to work out who "her" is. When more than one event fits, the follow-up asks which one (using the existing follow-up mechanism, with the events as tap-to-answer suggestions)
- Add "show up" and "speak up" to the follow-up options it already offers (fund, volunteer, get help, track policy)

### F5. Local lens for events elsewhere · P0

**User story:** As someone in any city, when something happens elsewhere I want to know who works on the same issue where I live.

**Requirements**
- Every event page outside the user's city has a **Near you** section, filled by issue tags and community served
- Filled from the directory first. If the user's city has too few matching orgs, run a live Tavily search for "[user's city] [issue] organization" and add what it finds.
- Uses the city from F0. With no city set, the section asks the user to pick one.
- In the chat: when someone asks about an event in another city, the answer covers that city and adds a short "near you" list for the city they're browsing. Today the chat answers for one city at a time, so this needs a second, smaller search.

### F6. Follow and alerts · P1

**User story:** As a responder, I want updates on an event, issue or org I care about.

**Requirements**
- Follow an event, an issue tag or an org
- Alerts for: a new statement, a new action (such as a vigil this weekend), a policy development (bill introduced or a hearing scheduled), the event resolved
- Delivery by email digest (daily or instant). Push notifications later.
- Requires simple accounts (email magic link). The demo has no accounts.

### F7. Org response tool · P1

**User story:** As an org, when an event in my area of work happens I want to post my response and an ask fast.

**Requirements**
- An org sees "Events matching your focus areas" on its profile
- It pastes a statement or link. Claude tags the response type and attaches it to the event.
- It adds an optional ask (donate, volunteer, attend, contact an official) that appears in "How can I help"
- Builds on the existing "Post an update" (`tagUpdate`) flow
- Brings back a self-serve way for an org to add itself (removed in Surbhit's branch; see 4b), so small cities aren't limited to what the web shows. Uses his styling.
- Verified org accounts get a ✓ badge (P1: email domain check. P2: manual review.)

### F8. Trust and safety · P0 (rules), P1 (tooling)

| Rule | Detail |
|---|---|
| Evidence before badge | No response badge without a source link. Anything inferred is labeled. |
| Neutral summaries | Claude summaries state what sources say, attributed ("Police said…", "Witnesses said…"). No verdicts. |
| Victim privacy | No addresses, family details or images beyond credible press. Honor family requests to remove details. |
| Verified fundraisers (Phase 2) | Shown only if linked by a known org, confirmed by family through credible press, or run by an established platform with clear organizer identity. Unverified ones are not shown. |
| Corrections | "Report an issue" on every event and org card. Flagged items are reviewed and the log is public. |
| Not a news outlet | Links to reporting. Doesn't break news or run unverified claims. |
| Fast-moving events | *Developing* events carry a banner: "Details may change." |

### F9. Multilingual · P1

**Requirements**
- Find and show org responses published in other languages. Which languages to search depends on the city: use the most common non-English languages spoken there (from census data), starting with Spanish and Chinese everywhere.
- Show the original plus a translation, labeled as machine translated
- Search works in those languages

## 7. Data model changes

Extends the SQLite schema in Surbhit's branch (`src/lib/db.ts`: `cities`, `orgs` and `signals` with a `city` column, `signal_orgs`). Event tables reference a city by its slug, the same way orgs and signals do.

```sql
-- One row per incident or policy change
CREATE TABLE events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  kind TEXT NOT NULL,              -- incident | policy | budget | ruling | other
  status TEXT NOT NULL DEFAULT 'developing',  -- developing | ongoing | resolved
  city TEXT NOT NULL,               -- cities.slug
  neighborhood TEXT,
  occurred_at TEXT,
  summary TEXT NOT NULL DEFAULT '',
  accounts TEXT NOT NULL DEFAULT '{}',   -- JSON: {official:[], witness:[], unconfirmed:[]}, each with source ids
  timeline TEXT NOT NULL DEFAULT '[]',   -- JSON: [{date, text, signal_id}]
  issue_tags TEXT NOT NULL DEFAULT '[]',
  communities TEXT NOT NULL DEFAULT '[]',
  jurisdiction TEXT,                     -- JSON: {level, agencies[], oversight[]}
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Articles (existing signals) attached to an event
CREATE TABLE event_signals (
  event_id INTEGER REFERENCES events(id) ON DELETE CASCADE,
  signal_id INTEGER REFERENCES signals(id) ON DELETE CASCADE,
  PRIMARY KEY (event_id, signal_id)
);

-- How an org responded to an event
CREATE TABLE event_responses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_id INTEGER REFERENCES events(id) ON DELETE CASCADE,
  org_id INTEGER REFERENCES orgs(id) ON DELETE CASCADE,
  type TEXT NOT NULL,          -- statement | action | policy | direct_support | related
  quote TEXT,
  evidence_url TEXT,           -- required unless type = 'related'
  language TEXT DEFAULT 'en',
  responded_at TEXT,
  source TEXT NOT NULL DEFAULT 'tavily+claude',  -- or 'org' when self-posted
  confidence REAL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Things people can do
CREATE TABLE actions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_id INTEGER REFERENCES events(id) ON DELETE CASCADE,
  org_id INTEGER REFERENCES orgs(id),
  type TEXT NOT NULL,          -- donate | attend | contact | volunteer | learn
  title TEXT NOT NULL,
  url TEXT NOT NULL,
  starts_at TEXT, location TEXT,
  verified INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Phase 1 (P1): follows and accounts
CREATE TABLE follows (
  user_email TEXT NOT NULL,
  target_type TEXT NOT NULL,   -- event | issue | org
  target_id TEXT NOT NULL,
  PRIMARY KEY (user_email, target_type, target_id)
);
```

**Changes to `orgs`:** `city` already exists. Add `scope` (local / state / national), `communities` (JSON), `languages` (JSON), `verified` (0/1), `press_url`, `donate_url`, `volunteer_url`. The existing `neighborhood` column stays.

**`cities` already exists** in Surbhit's branch (`slug`, `name`, `region`, `country`, `gov_body`, `legislature`, `refreshed_at`, `discovered_at`, `created_at`). Add only:

```sql
ALTER TABLE cities ADD COLUMN neighborhoods TEXT NOT NULL DEFAULT '[]';
ALTER TABLE cities ADD COLUMN languages TEXT NOT NULL DEFAULT '[]';
ALTER TABLE cities ADD COLUMN last_visited_at TEXT;   -- decides which cities get scheduled sweeps
ALTER TABLE cities ADD COLUMN enhanced INTEGER NOT NULL DEFAULT 0;  -- 1 for SF; replaces SF_SLUG checks over time
```

The `follows` table also accepts `target_type = 'city'`.

## 8. Pipelines (in `src/lib/ai.ts`)

**Already in Surbhit's branch:** `refreshFromWeb(city)` (city news feed), `discoverOrgs(city)` (directory builder), `planChat` and `answerQuestion` (chat), `tagUpdate(org, city, text)`. The new functions below build on them: `sweepCity` extends `refreshFromWeb` and `queriesFor`, `findLocalOrgs` reuses `discoverOrgs` and `saveFoundOrg`, and `answerQuery` extends `answerQuestion`.

| Function | Tavily | Claude | Trigger |
|---|---|---|---|
| `sweepCity(cityId)` | `search` news, last 7 days, issues × city name and neighborhoods (plus priority outlets in enhanced cities) | Feeds `detectEvents` | First visit to a city, then on a schedule for active cities (F0) |
| `detectEvents(articles)` | none (takes sweep results) | Group articles into new or existing events. Write summary, timeline, tags, accounts. | After each city or national sweep |
| `sweepNational()` | `search` news, last 72h, issue queries with no city | Feeds `detectEvents` | Every 30 min |
| `findResponses(eventId)` | `search` for statements, vigils and policy responses. `extract` org press pages. | Assign badges, pull quotes, confirm it's the same event, auto-add new orgs | When an event is created, then every 2h while developing |
| `extractActions(eventId)` | `extract` response and event pages | Pull donate, attend, volunteer and learn actions with dates and places | After `findResponses` |
| `resolveJurisdiction(eventId)` | `search` for the agency involved and the city's officials | Name the oversight bodies and officials to contact, for whatever city the event is in (enhanced cities use their configured officials) | On event creation |
| `findLocalOrgs(cityId, issue)` | `search` "[city] [issue] organization", `extract` their sites | Build org profiles for the city and add them to the directory | When a city or "Near you" section has too few matching orgs |
| `answerQuery(q, cityId)` | Live `search` when the directory is thin | Interpret the question (including a city named in it), match events, orgs and actions, write the answer | On search |
| `tagResponse(org, text)` | none | Extends `tagUpdate`: type, event match, ask | When an org posts |

Every Claude output uses structured outputs and must include source ids for each claim. Outputs without sources are dropped.

## 9. Pages and routes

| Page | Route | New / existing |
|---|---|---|
| Home: chat bar; with a city, "Happening in [city]" and major national events | `/` and `/?city=[slug]` | Built as chat + city feed; change the feed to events |
| Event page | `/events/[slug]` | New |
| All events | `/events` | New |
| Org profile + responses timeline | `/orgs/[slug]` | Changed |
| Organizations directory | `/orgs` | Existing |
| Policy tracker (enhanced cities; SF today) | `/policies?city=san-francisco` | Built (SF only); link to events |
| For funders | `/funders` | Existing |

| API | Purpose |
|---|---|
| `POST /api/refresh` | Extend to run `sweepCity` (or `sweepNational`) → `detectEvents` → `findResponses` → `extractActions` |
| `POST /api/chat` | **Built.** Chat: city, follow-ups, answer. Extend with events and actions. |
| `GET /api/events`, `GET /api/events/[slug]` | Event data |
| `POST /api/events/[slug]/respond` | Org posts a response |
| `POST /api/report` | Report an issue |

## 10. Build order

### Phase 0: Demo (about 2 to 3 days)
Goal: show Scenarios A, B and C end to end, live, in SF **and** in a city with no data.
- ✅ Done (Surbhit): any city through the chat, auto first refresh, directory builder, SF extras, chat bar, new styling
- ✅ Done Dec 16: incident searches, civil rights / community safety issue group, answer-without-saving when the city cap is hit
- F1 Event pages (detection on the Refresh button and on cold start, no cron yet)
- F2 Who's responding (statement, action and policy badges; related work from the directory)
- F3 How can I help (donate and attend from org pages; Speak up with jurisdiction; no victim funds)
- F4 Chat answers that lead with events and actions
- F5 Near you, using the user's city
- F8 rules built into the prompts (evidence required, neutral wording, no personal details)
- SF as the first enhanced city: grow the curated seed to 20 to 30 orgs across Asian American, immigrant rights, police accountability, legal aid and victim services. Everything else must work with zero seed data.

**Demo script:** with the city set to SF, ask the chat "support Asian American orgs after subway attack" → event page → responding orgs with quotes → SF orgs near you → action. Then **switch to a city nobody has searched** (ask the audience to name one) → watch "Happening in [city]" fill in live, with local orgs discovered from the web.

### Phase 1: Public launch, all US cities (about 3 to 4 weeks)
- Scheduled sweeps for active cities and the national sweep, plus re-checking of developing events
- Quality checks across a test set of 10 cities of different sizes and regions
- SF enhanced layers: neighborhood boundaries, supervisor lookup, Board of Supervisors tracking, priority local outlets
- F6 Follow and email alerts (magic-link accounts), F7 Org response tool with verified orgs
- F8 reporting and review queue, F9 multilingual (Spanish and Chinese first, more per city)
- Move from SQLite to hosted Postgres

### Phase 2: Grow
- Verified victim and family fundraisers
- More enhanced cities, with local partners
- Cities outside the US
- Push notifications, SMS alerts
- Funder dashboards that link events to grant opportunities
- Public API for newsrooms

## 11. Success measures

| Measure | Target (first 3 months after launch) |
|---|---|
| Time from first article to event page (active cities) | Under 1 hour |
| First visit to a new city: time to first sourced event | Under 60 seconds |
| Cities with at least one visit | 200+ |
| Events with at least 3 responding orgs, in non-enhanced cities | 50% |
| Events with at least 3 responding orgs, in SF | 70% |
| Response badges confirmed accurate on spot checks | 95% or more |
| Responders who click at least one action | 25% of event page visitors |
| Orgs that post their own response after an alert | 30% of verified orgs |

## 12. Risks

| Risk | Mitigation |
|---|---|
| Wrong org linked to an event | Evidence required, same-event check, corrections flow |
| Misinformation in fast-moving incidents | Attributed accounts, "developing" banner, link only to credible outlets |
| Scam fundraisers | None in Phase 0 and 1, verification rules in Phase 2 |
| Appearing partisan | Neutral summaries, list all responding orgs that meet the evidence rule, publish the inclusion rules |
| Harm to victims or families | Privacy rules, removal on request |
| Search costs per event and per city | Cache sweeps, sweep only active cities on a schedule, limit re-checks to developing events, batch queries |
| Thin coverage in small cities (few outlets, orgs with little web presence) | Widen to county and region, include local TV and community media, label "limited coverage", let orgs add themselves (F7) |
| New-city cap blocks a real user | The cap is off by default (Dec 20). If it's ever switched on, the chat still answers from a live search without saving the city (see 4b) |
| Quality worse outside SF | Test set of 10 cities in Phase 1, and every P0 test run in non-enhanced cities |

## 13. Still open

1. Should CivicPulse ever rank orgs (for example "most active responder"), or only list them?
2. Who reviews reports and flagged items in Phase 1: Karen, partners, or community moderators?
3. Do orgs need to opt in before being listed, or can anyone with public evidence appear (with an opt-out)?
4. Name: keep **CivicPulse**, or use **Pulse** from the nationwide version?
