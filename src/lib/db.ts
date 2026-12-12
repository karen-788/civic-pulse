import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";
import { SEED_ORGS } from "./seed";

export type Org = {
  id: number;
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

declare global {
  var __civicDb: DatabaseSync | undefined;
}

function init(): DatabaseSync {
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  const db = new DatabaseSync(DB_PATH);
  db.exec(`
    CREATE TABLE IF NOT EXISTS orgs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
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
    CREATE TABLE IF NOT EXISTS signals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      kind TEXT NOT NULL,
      title TEXT NOT NULL,
      summary TEXT NOT NULL DEFAULT '',
      url TEXT UNIQUE,
      source_name TEXT,
      published_at TEXT,
      topics TEXT NOT NULL DEFAULT '[]',
      urgency TEXT NOT NULL DEFAULT 'medium',
      policy_status TEXT,
      update_type TEXT,
      impact TEXT,
      created_by TEXT NOT NULL DEFAULT 'tavily+claude',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS signal_orgs (
      signal_id INTEGER NOT NULL REFERENCES signals(id) ON DELETE CASCADE,
      org_id INTEGER NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
      reason TEXT,
      PRIMARY KEY (signal_id, org_id)
    );
  `);
  const count = db.prepare("SELECT COUNT(*) AS n FROM orgs").get() as { n: number };
  if (count.n === 0) {
    for (const o of SEED_ORGS) insertOrg(db, { ...o, source: "seed" });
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

type OrgInput = {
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
    `INSERT INTO orgs (slug, name, website, neighborhood, mission, focus_areas, needs, source)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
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

export function findOrgByName(name: string): Org | null {
  const r = db()
    .prepare("SELECT * FROM orgs WHERE lower(name) = lower(?) OR slug = ?")
    .get(name, slugify(name));
  return r ? rowToOrg(r as Record<string, unknown>) : null;
}

export function listOrgs(): Org[] {
  return (db().prepare("SELECT * FROM orgs ORDER BY updated_at DESC, name").all() as Record<string, unknown>[]).map(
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

export function signalExists(url: string): boolean {
  return !!db().prepare("SELECT 1 FROM signals WHERE url = ?").get(url);
}

type SignalInput = Omit<Signal, "id" | "created_at" | "orgs"> & {
  orgLinks: { orgId: number; reason?: string | null }[];
};

export function createSignal(s: SignalInput): number {
  const d = db();
  const res = d
    .prepare(
      `INSERT OR IGNORE INTO signals (kind, title, summary, url, source_name, published_at, topics, urgency, policy_status, update_type, impact, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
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

export function listSignals(opts: { kind?: string; orgSlug?: string; limit?: number } = {}): Signal[] {
  const d = db();
  const where: string[] = [];
  const params: (string | number)[] = [];
  if (opts.kind) {
    where.push("s.kind = ?");
    params.push(opts.kind);
  }
  if (opts.orgSlug) {
    where.push("s.id IN (SELECT so.signal_id FROM signal_orgs so JOIN orgs o ON o.id = so.org_id WHERE o.slug = ?)");
    params.push(opts.orgSlug);
  }
  const sql = `SELECT s.* FROM signals s ${where.length ? "WHERE " + where.join(" AND ") : ""}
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

export function stats() {
  const d = db();
  const one = (sql: string) => (d.prepare(sql).get() as { n: number }).n;
  return {
    orgs: one("SELECT COUNT(*) AS n FROM orgs"),
    news: one("SELECT COUNT(*) AS n FROM signals WHERE kind = 'news'"),
    policies: one("SELECT COUNT(*) AS n FROM signals WHERE kind = 'policy'"),
    updates: one("SELECT COUNT(*) AS n FROM signals WHERE kind = 'org_update'"),
    urgent: one("SELECT COUNT(*) AS n FROM signals WHERE urgency = 'high'"),
  };
}
