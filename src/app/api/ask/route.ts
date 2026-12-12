import { funderBrief } from "@/lib/ai";
import { listSignals } from "@/lib/db";

export const maxDuration = 180;

export async function POST(req: Request) {
  try {
    const { question } = (await req.json()) as { question?: string };
    if (!question?.trim()) return Response.json({ error: "Ask a question" }, { status: 400 });
    const ctx = listSignals({ limit: 40 })
      .map((s) => `- [${s.kind}/${s.urgency}] ${s.title}: ${s.summary} (orgs: ${s.orgs.map((o) => o.slug).join(", ") || "none"})`)
      .join("\n");
    return Response.json(await funderBrief(question, ctx));
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 500 });
  }
}
