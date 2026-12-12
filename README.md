# CivicPulse SF

**A living directory of San Francisco community organizations: the news and policy affecting them, and what they need right now.**

Built at the Claude Community × Tavily Build Day (SF, Dec 12 2026). Track: Open lane, with a City Hall Decoded angle.

## The problem
Nonprofits doing great work are hard to see. Funders, partners and residents don't know who works on what, which new laws or budget cuts are about to hit them, or what they need this week. Directories exist, but they're static and go stale.

## What it does
| | Tavily | Claude |
|---|---|---|
| **Live Pulse refresh** | `search` (news, past month) across SF nonprofit, City Hall, budget and Sacramento queries | Triages each article into news/policy signals, rates urgency, tracks bill status, links stories to orgs, and **adds orgs it discovers in the news** |
| **Add your org in 30 seconds** | `extract` reads the org's website | Drafts the profile (mission, focus areas, programs, stated needs) for the org to check and publish |
| **Post an update** | | Tags a plain-text update (new program, funding change, need) with type, urgency and topics so the right funders see it |
| **Ask CivicPulse (funders)** | Live `search` research on the question | Writes a brief that combines our directory, recent signals and web sources, and recommends orgs |

Pages: **Pulse** (feed with filters), **Organizations** (directory), **Policy tracker** (kanban by stage), **For funders** (urgent signals, posted needs, Q&A).

## Run it
```bash
npm install
cp .env.example .env.local   # add ANTHROPIC_API_KEY and TAVILY_API_KEY
npm run dev
```
Open http://localhost:3000 and press **Refresh from the live web**.

Requires Node 22.13+ (uses built-in `node:sqlite`; the DB is created in `data/` and seeded with 8 SF orgs).

## Stack
Next.js 16 · TypeScript · Tailwind · SQLite (`node:sqlite`) · `@anthropic-ai/sdk` (Claude Fable 5.2, structured outputs) · `@tavily/core`

Code map: `src/lib/ai.ts` (all Claude + Tavily pipelines), `src/lib/db.ts` (data), `src/app/api/*` (routes).

## Team
Karen & Surbhit
