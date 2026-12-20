import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";
import { SEED_ORGS } from "./seed";

export const SF_SLUG = "san-francisco";

export type City = {
  slug: string;
  name: string;
  region: string;
  country: string;
  gov_body: string;
  legislature: string;
  refreshed_at: string | null;
  discovered_at: string | null;
  created_at: string;
};

export type Place = Pick<City, "name" | "region" | "country" | "gov_body" | "legislature">;

const SF: Place = {
  name: "San Francisco",
  region: "California",
  country: "United States",
  gov_body: "Board of Supervisors",
  legislature: "California State Legislature",
};

export type Org = {
  id: number;
  city: string;
  slug: string;
  name: string;
  website: string | null;
  neighborhood: string | null;
  mission: string;
  focus_areas: string[];
  needs: string[];
  source: "seed" | "web" | "news" | "org";
  created_at: string;
  updated_at: string;
};

export type SignalKind = "news" | "policy" | "org_update";

export type Signal = {
  id: number;
  city: string;
  kind: SignalKind;
  title: string;
  summary: string;
  url: string | null;
  source_name: string | null;
  published_at: string | null;
  topics: string[];
  urgency: "high" | "medium" | "low";
  policy_status: string | null;
  update_type: string | null;
  impact: string | null;
  created_by: "tavily+claude" | "org";
  created_at: string;
  orgs: { slug: string; name: string; reason: string | null }[];
};

const DB_PATH = path.join(process.cwd(), "data", "civicpulse.db");

const SIGNAL_COLUMNS = `
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  city TEXT NOT NULL,
  kind TEXT NOT NULL,
  title TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  url TEXT,
  source_name TEXT,
  published_at TEXT,
  topics TEXT NOT NULL DEFAULT '[]',
  urgency TEXT NOT NULL DEFAULT 'medium',
  policy_status TEXT,
  update_type TEXT,
  impact TEXT,
  created_by TEXT NOT NULL DEFAULT 'tavily+claude',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (city, url)
`;

declare global {
  var __civicDb: DatabaseSync | undefined;
}

const hasColumn = (d: DatabaseSync, table: string, column: string) =>
  (d.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[]).some((c) => c.name === column);

/** Databases from before multi-city support hold only SF data, so label all of it SF. */
function migrateToCities(d: DatabaseSync) {
  if (hasColumn(d, "orgs", "city")) return;
  // Signals are rebuilt because the same article can now matter to more than one city.
  // Foreign keys go off so dropping the old table doesn't cascade into signal_orgs.
  d.exec("PRAGMA foreign_keys = OFF");
  try {
    d.exec(`
      BEGIN;
      ALTER TABLE orgs ADD COLUMN city TEXT NOT NULL DEFAULT '${SF_SLUG}';
      CREATE TABLE signals_new (${SIGNAL_COLUMNS});
      INSERT INTO signals_new (id, city, kind, title, summary, url, source_name, published_at, topics, urgency, policy_status, update_type, impact, created_by, created_at)
        SELECT id, '${SF_SLUG}', kind, title, summary, url, source_name, published_at, topics, urgency, policy_status, update_type, impact, created_by, created_at FROM signals;
      DROP TABLE signals;
      ALTER TABLE signals_new RENAME TO signals;
      COMMIT;
    `);
  } catch (e) {
    if (d.isTransaction) d.exec("ROLLBACK");
    throw e;
  } finally {
    d.exec("PRAGMA foreign_keys = ON");
  }
}

function init(): DatabaseSync {
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  const db = new DatabaseSync(DB_PATH);
  if (hasColumn(db, "orgs", "id")) migrateToCities(db);
  db.exec(`
    CREATE TABLE IF NOT EXISTS cities (
      slug TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      region TEXT NOT NULL,
      country TEXT NOT NULL,
      gov_body TEXT NOT NULL,
      legislature TEXT NOT NULL,
      refreshed_at TEXT,
      discovered_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS orgs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      city TEXT NOT NULL DEFAULT '${SF_SLUG}',
      slug TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      website TEXT,
      neighborhood TEXT,
      mission TEXT NOT NULL DEFAULT '',
      focus_areas TEXT NOT NULL DEFAULT '[]',
      needs TEXT NOT NULL DEFAULT '[]',
      source TEXT NOT NULL DEFAULT 'seed',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS signals (${SIGNAL_COLUMNS});
    CREATE TABLE IF NOT EXISTS signal_orgs (
      signal_id INTEGER NOT NULL REFERENCES signals(id) ON DELETE CASCADE,
      org_id INTEGER NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
      reason TEXT,
      PRIMARY KEY (signal_id, org_id)
    );
  `);
  if (!hasColumn(db, "cities", "discovered_at")) db.exec("ALTER TABLE cities ADD COLUMN discovered_at TEXT");
  if (!getCity(SF_SLUG, db)) {
    insertCity(db, SF_SLUG, SF);
    // An SF feed that already has stories doesn't need the automatic first search.
    db.prepare("UPDATE cities SET refreshed_at = datetime('now') WHERE slug = ? AND EXISTS (SELECT 1 FROM signals)").run(SF_SLUG);
  }
  const count = db.prepare("SELECT COUNT(*) AS n FROM orgs WHERE city = ?").get(SF_SLUG) as { n: number };
  if (count.n === 0) {
    for (const o of SEED_ORGS) insertOrg(db, { ...o, city: SF_SLUG, source: "seed" });
  }
  return db;
}

export function db(): DatabaseSync {
  if (!globalThis.__civicDb) globalThis.__civicDb = init();
  return globalThis.__civicDb;
}

export function slugify(s: string) {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 60);
}

function insertCity(d: DatabaseSync, slug: string, p: Place) {
  d.prepare("INSERT INTO cities (slug, name, region, country, gov_body, legislature) VALUES (?, ?, ?, ?, ?, ?)").run(
    slug,
    p.name,
    p.region,
    p.country,
    p.gov_body,
    p.legislature
  );
}

export function getCity(slug: string, d: DatabaseSync = db()): City | null {
  return (d.prepare("SELECT * FROM cities WHERE slug = ?").get(slug) as City | undefined) ?? null;
}

export function listCities(): City[] {
  return db().prepare("SELECT * FROM cities ORDER BY name").all() as City[];
}

/** Thrown when today's new-city limit is reached. The chat still answers, without saving the city. */
export class CityLimitError extends Error {
  constructor() {
    super("We've reached today's limit for adding new cities. Try again tomorrow, or ask about a city already in CivicPulse.");
  }
}

/** A place that isn't saved: same shape as a City, with an empty slug so nothing is stored under it. */
export function unsavedCity(p: Place): City {
  return { ...p, slug: "", refreshed_at: null, discovered_at: null, created_at: "" };
}

/**
 * Return the stored city for a place, adding it if it's new. Every city is added: there's no daily cap unless
 * NEW_CITIES_PER_DAY is set, an emergency brake on API costs (each new city runs paid searches).
 */
export function ensureCity(p: Place): City {
  const d = db();
  const known = d
    .prepare("SELECT * FROM cities WHERE lower(name) = lower(?) AND lower(region) = lower(?) AND lower(country) = lower(?)")
    .get(p.name, p.region, p.country) as City | undefined;
  if (known) return known;
  const slug = slugify(`${p.name} ${p.region}`) || `place-${Date.now()}`;
  const sameSlug = getCity(slug);
  if (sameSlug) return sameSlug;

  const cap = Number(process.env.NEW_CITIES_PER_DAY);
  if (!process.env.NEW_CITIES_PER_DAY || !Number.isFinite(cap)) {
    insertCity(d, slug, p);
    return getCity(slug)!;
  }
  const today = d.prepare("SELECT COUNT(*) AS n FROM cities WHERE slug != ? AND created_at >= datetime('now', '-1 day')").get(SF_SLUG) as { n: number };
  if (today.n >= cap) throw new CityLimitError();
  insertCity(d, slug, p);
  return getCity(slug)!;
}

/** True for only one caller, so two visitors opening a new city don't both pay for its first search. */
export function claimFirstRefresh(slug: string): boolean {
  return db().prepare("UPDATE cities SET refreshed_at = datetime('now') WHERE slug = ? AND refreshed_at IS NULL").run(slug).changes > 0;
}

export function setRefreshed(slug: string, ok: boolean) {
  db().prepare(`UPDATE cities SET refreshed_at = ${ok ? "datetime('now')" : "NULL"} WHERE slug = ?`).run(slug);
}

/** Marks the one-time, issue-by-issue org search as done, so later refreshes only look for news. */
export function setDiscovered(slug: string) {
  db().prepare("UPDATE cities SET discovered_at = datetime('now') WHERE slug = ?").run(slug);
}

type OrgInput = {
  city: string;
  name: string;
  website?: string | null;
  neighborhood?: string | null;
  mission?: string;
  focus_areas?: string[];
  needs?: string[];
  source: Org["source"];
};

function insertOrg(d: DatabaseSync, o: OrgInput): Org {
  let slug = slugify(o.name) || "org";
  const exists = d.prepare("SELECT id FROM orgs WHERE slug = ?");
  for (let i = 2; exists.get(slug); i++) slug = `${slugify(o.name)}-${i}`;
  d.prepare(
    `INSERT INTO orgs (city, slug, name, website, neighborhood, mission, focus_areas, needs, source)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    o.city,
    slug,
    o.name,
    o.website ?? null,
    o.neighborhood ?? null,
    o.mission ?? "",
    JSON.stringify(o.focus_areas ?? []),
    JSON.stringify(o.needs ?? []),
    o.source
  );
  return getOrg(slug, d)!;
}

export function createOrg(o: OrgInput): Org {
  return insertOrg(db(), o);
}

function rowToOrg(r: Record<string, unknown>): Org {
  return {
    ...(r as unknown as Org),
    focus_areas: JSON.parse(String(r.focus_areas ?? "[]")),
    needs: JSON.parse(String(r.needs ?? "[]")),
  };
}

export function getOrg(slug: string, d: DatabaseSync = db()): Org | null {
  const r = d.prepare("SELECT * FROM orgs WHERE slug = ?").get(slug);
  return r ? rowToOrg(r as Record<string, unknown>) : null;
}

export function listOrgs(city: string): Org[] {
  return (db().prepare("SELECT * FROM orgs WHERE city = ? ORDER BY updated_at DESC, name").all(city) as Record<string, unknown>[]).map(
    rowToOrg
  );
}

export function updateOrgNeeds(slug: string, needs: string[]) {
  db()
    .prepare("UPDATE orgs SET needs = ?, updated_at = datetime('now') WHERE slug = ?")
    .run(JSON.stringify(needs), slug);
}

export function touchOrg(id: number) {
  db().prepare("UPDATE orgs SET updated_at = datetime('now') WHERE id = ?").run(id);
}

/** A city's stories with fewer than `min` linked organizations, newest first. */
export function signalsNeedingOrgs(city: string, min = 2, limit = 100): Signal[] {
  const ids = db()
    .prepare(
      `SELECT s.id FROM signals s WHERE s.city = ? AND (SELECT COUNT(*) FROM signal_orgs so WHERE so.signal_id = s.id) < ?
       ORDER BY COALESCE(s.published_at, s.created_at) DESC LIMIT ?`
    )
    .all(city, min, limit)
    .map((r) => Number((r as { id: number }).id));
  const want = new Set(ids);
  return listSignals({ city, limit: 1000 }).filter((s) => want.has(s.id));
}

/** Links organizations to an existing story. Links it already has are kept. */
export function linkSignalOrgs(signalId: number, links: { orgId: number; reason: string }[]) {
  const link = db().prepare("INSERT OR IGNORE INTO signal_orgs (signal_id, org_id, reason) VALUES (?, ?, ?)");
  for (const l of links) {
    link.run(signalId, l.orgId, l.reason);
    touchOrg(l.orgId);
  }
}

export function signalExists(city: string, url: string): boolean {
  return !!db().prepare("SELECT 1 FROM signals WHERE city = ? AND url = ?").get(city, url);
}

type SignalInput = Omit<Signal, "id" | "created_at" | "orgs"> & {
  orgLinks: { orgId: number; reason?: string | null }[];
};

export function createSignal(s: SignalInput): number {
  const d = db();
  const res = d
    .prepare(
      `INSERT OR IGNORE INTO signals (city, kind, title, summary, url, source_name, published_at, topics, urgency, policy_status, update_type, impact, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      s.city,
      s.kind,
      s.title,
      s.summary,
      s.url,
      s.source_name,
      s.published_at,
      JSON.stringify(s.topics),
      s.urgency,
      s.policy_status,
      s.update_type,
      s.impact,
      s.created_by
    );
  const id = Number(res.lastInsertRowid);
  if (!res.changes) return 0;
  const link = d.prepare("INSERT OR IGNORE INTO signal_orgs (signal_id, org_id, reason) VALUES (?, ?, ?)");
  for (const l of s.orgLinks) {
    link.run(id, l.orgId, l.reason ?? null);
    touchOrg(l.orgId);
  }
  return id;
}

export function listSignals(opts: { city: string; kind?: string; orgSlug?: string; limit?: number }): Signal[] {
  const d = db();
  const where = ["s.city = ?"];
  const params: (string | number)[] = [opts.city];
  if (opts.kind) {
    where.push("s.kind = ?");
    params.push(opts.kind);
  }
  if (opts.orgSlug) {
    where.push("s.id IN (SELECT so.signal_id FROM signal_orgs so JOIN orgs o ON o.id = so.org_id WHERE o.slug = ?)");
    params.push(opts.orgSlug);
  }
  const sql = `SELECT s.* FROM signals s WHERE ${where.join(" AND ")}
    ORDER BY CASE s.urgency WHEN 'high' THEN 0 WHEN 'medium' THEN 1 ELSE 2 END, COALESCE(s.published_at, s.created_at) DESC
    LIMIT ?`;
  params.push(opts.limit ?? 100);
  const rows = d.prepare(sql).all(...params) as Record<string, unknown>[];
  const orgsFor = d.prepare(
    "SELECT o.slug, o.name, so.reason FROM signal_orgs so JOIN orgs o ON o.id = so.org_id WHERE so.signal_id = ?"
  );
  return rows.map((r) => ({
    ...(r as unknown as Signal),
    topics: JSON.parse(String(r.topics ?? "[]")),
    orgs: orgsFor.all(Number(r.id)) as Signal["orgs"],
  }));
}

export function stats(city: string) {
  const d = db();
  const one = (sql: string) => (d.prepare(sql).get(city) as { n: number }).n;
  return {
    orgs: one("SELECT COUNT(*) AS n FROM orgs WHERE city = ?"),
    news: one("SELECT COUNT(*) AS n FROM signals WHERE city = ? AND kind = 'news'"),
    policies: one("SELECT COUNT(*) AS n FROM signals WHERE city = ? AND kind = 'policy'"),
    urgent: one("SELECT COUNT(*) AS n FROM signals WHERE city = ? AND urgency = 'high'"),
  };
}
