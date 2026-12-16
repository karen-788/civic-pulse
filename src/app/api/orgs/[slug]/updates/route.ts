import { tagUpdate } from "@/lib/ai";
import { createSignal, getCity, getOrg, updateOrgNeeds } from "@/lib/db";

export const maxDuration = 120;

export async function POST(req: Request, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params;
  const org = getOrg(slug);
  if (!org) return Response.json({ error: "Org not found" }, { status: 404 });
  const { text, needs } = (await req.json()) as { text?: string; needs?: string[] };
  if (needs) updateOrgNeeds(slug, needs);
  if (!text?.trim()) return Response.json({ ok: true });

  let tags: Awaited<ReturnType<typeof tagUpdate>>;
  try {
    tags = await tagUpdate(org, getCity(org.city)!, text);
  } catch {
    tags = { title: text.slice(0, 80), update_type: "program update", urgency: "medium", topics: org.focus_areas.slice(0, 2), impact: "" };
  }
  createSignal({
    city: org.city,
    kind: "org_update",
    title: tags.title,
    summary: text.trim(),
    url: null,
    source_name: org.name,
    published_at: new Date().toISOString(),
    topics: tags.topics,
    urgency: tags.urgency,
    policy_status: null,
    update_type: tags.update_type,
    impact: tags.impact || null,
    created_by: "org",
    orgLinks: [{ orgId: org.id, reason: "Posted by the organization" }],
  });
  return Response.json({ ok: true, tags });
}
