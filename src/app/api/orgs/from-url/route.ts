import { profileFromWebsite } from "@/lib/ai";

export const maxDuration = 120;

export async function POST(req: Request) {
  try {
    const { url } = (await req.json()) as { url?: string };
    if (!url || !/^https?:\/\//.test(url)) return Response.json({ error: "Enter a full URL starting with http" }, { status: 400 });
    return Response.json(await profileFromWebsite(url));
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 500 });
  }
}
