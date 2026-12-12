import { createOrg, findOrgByName } from "@/lib/db";

export async function POST(req: Request) {
  const b = (await req.json()) as {
    name?: string;
    website?: string;
    neighborhood?: string;
    mission?: string;
    focus_areas?: string[];
    needs?: string[];
  };
  if (!b.name?.trim()) return Response.json({ error: "Name is required" }, { status: 400 });
  const existing = findOrgByName(b.name);
  if (existing) return Response.json({ slug: existing.slug, existing: true });
  const org = createOrg({
    name: b.name.trim(),
    website: b.website || null,
    neighborhood: b.neighborhood || null,
    mission: b.mission ?? "",
    focus_areas: b.focus_areas ?? [],
    needs: b.needs ?? [],
    source: "org",
  });
  return Response.json({ slug: org.slug });
}
