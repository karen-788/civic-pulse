import { refreshFromWeb } from "@/lib/ai";

export const maxDuration = 300;

export async function POST() {
  try {
    return Response.json(await refreshFromWeb());
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 500 });
  }
}
