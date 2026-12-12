"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";

const NEED_OPTIONS = ["funding", "volunteers", "in-kind donations", "partners", "space", "pro bono help"];

export default function UpdateForm({ slug, needs }: { slug: string; needs: string[] }) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [sel, setSel] = useState<string[]>(needs);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const r = await fetch(`/api/orgs/${slug}/updates`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text, needs: sel }),
    });
    const j = await r.json();
    setBusy(false);
    if (!r.ok) return setMsg(j.error);
    setText("");
    setMsg(j.tags ? `Posted. Claude tagged it as “${j.tags.update_type}” (${j.tags.urgency} urgency) so the right funders see it.` : "Saved.");
    router.refresh();
  }

  return (
    <form onSubmit={submit} className="space-y-3 rounded-lg border border-stone-200 bg-white p-4">
      <h3 className="font-medium">Post an update</h3>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={3}
        placeholder="New program, funding change, something you need… write it like a text message. Claude tags it for you."
        className="w-full rounded-md border border-stone-300 p-2 text-sm"
      />
      <div>
        <div className="mb-1 text-xs text-stone-500">What do you need right now?</div>
        <div className="flex flex-wrap gap-1.5">
          {NEED_OPTIONS.map((n) => (
            <button
              type="button"
              key={n}
              onClick={() => setSel((s) => (s.includes(n) ? s.filter((x) => x !== n) : [...s, n]))}
              className={`rounded-full border px-2.5 py-0.5 text-xs ${sel.includes(n) ? "border-red-300 bg-red-50 text-red-800" : "border-stone-200 text-stone-600"}`}
            >
              {n}
            </button>
          ))}
        </div>
      </div>
      <div className="flex items-center gap-3">
        <button disabled={busy} className="rounded-full bg-stone-900 px-4 py-1.5 text-sm text-white disabled:opacity-60">
          {busy ? "Claude is tagging…" : "Post"}
        </button>
        {msg && <span className="text-xs text-stone-600">{msg}</span>}
      </div>
    </form>
  );
}
