# CivicPulse

**A living directory of community organizations in any city, with extra features for San Francisco: the news and policy affecting them, and what they need right now.**

Built at the Claude Community × Tavily Build Day (SF, Dec 12 2026). Track: Open lane, with a City Hall Decoded angle.

## The problem
Nonprofits doing great work are hard to see. Funders, partners and residents don't know who works on what, which new laws or budget cuts are about to hit them, or what they need this week. Directories exist, but they're static and go stale.

## What it does
| | Tavily | Claude |
|---|---|---|
| **Live Pulse refresh** | `search` (news, past month) across local nonprofit, city government, budget and state policy queries | Triages each article into news/policy signals, rates urgency, tracks bill status, links stories to orgs, and **adds orgs it discovers in the news** |
| **Directory builder** | `search` across nine issues (housing, food, youth, health and more) on a city's first refresh | Lists the nonprofits named in the results and adds them to the directory |
| **Post an update** | | Tags a plain-text update (new program, funding change, need) with type, urgency and topics so the right funders see it |
| **Chat bar** | Live `search` research on the question | Works out the city or area (required), asks follow-up questions when they'd change the answer, then replies with matching signals, orgs and sources, and adds new orgs it finds to the directory |

Pages: **Pulse** (feed), **Organizations** (directory), **Policy tracker** (grouped by stage, SF only). There are no manual filters: ask the chat to narrow things down.

## Cities
Name any city or area in the chat. A new one is added to the database and runs its first web search automatically; its link is `/?city=austin-texas`. San Francisco also has hand-written searches, a starter directory and the policy tracker.

Every city is added and gets its own pages. Each new city runs paid searches, so `NEW_CITIES_PER_DAY` can set a daily cap as an emergency brake; it's off by default.

## Run it
```bash
npm install
cp .env.example .env.local   # add ANTHROPIC_API_KEY and TAVILY_API_KEY
npm run dev
```
Open http://localhost:3000 and ask a question.

Requires Node 22.13+ (uses built-in `node:sqlite`; the DB is created in `data/` and seeded with 8 SF orgs).

## Stack
Next.js 16 · TypeScript · Tailwind · SQLite (`node:sqlite`) · `@anthropic-ai/sdk` (Claude Fable 5.2 by default, or any model set in `CLAUDE_MODEL`; structured outputs) · `@tavily/core`

Code map: `src/lib/ai.ts` (all Claude + Tavily pipelines), `src/lib/db.ts` (data), `src/app/api/*` (routes).

## Team
Karen & Surbhit
