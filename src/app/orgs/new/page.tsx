"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";

type Profile = { name: string; neighborhood: string; mission: string; focus_areas: string[]; programs: string[]; needs: string[]; website: string };

export default function NewOrg() {
  const router = useRouter();
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [p, setP] = useState<Profile | null>(null);

  async function draft(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    const r = await fetch("/api/orgs/from-url", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ url }) });
    const j = await r.json();
    setBusy(false);
    if (!r.ok) return setErr(j.error);
    setP(j);
  }

  async function save() {
    if (!p) return;
    const mission = p.programs.length ? `${p.mission} Programs: ${p.programs.join(", ")}.` : p.mission;
    const r = await fetch("/api/orgs", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...p, mission }) });
    const j = await r.json();
    if (r.ok) router.push(`/orgs/${j.slug}`);
    else setErr(j.error);
  }

  const field = "w-full rounded-md border border-stone-300 bg-white p-2 text-sm";

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Add your organization in 30 seconds</h1>
        <p className="mt-1 text-stone-600">Paste your website. Tavily reads it, Claude drafts your profile, you check it and publish.</p>
      </div>
      <form onSubmit={draft} className="flex gap-2">
        <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://your-org.org" className="flex-1 rounded-full border border-stone-300 bg-white px-4 py-2 text-sm" />
        <button disabled={busy} className="rounded-full bg-orange-600 px-5 py-2 text-sm font-medium text-white disabled:opacity-60">
          {busy ? "Reading your site…" : "Draft my profile"}
        </button>
      </form>
      {busy && <p className="text-sm text-stone-500">Tavily is extracting your site, then Claude writes the profile…</p>}
      {err && <p className="text-sm text-red-600">{err}</p>}
      {p && (
        <div className="space-y-3 rounded-lg border border-stone-200 bg-white p-5">
          <label className="block text-xs text-stone-500">Name<input className={field} value={p.name} onChange={(e) => setP({ ...p, name: e.target.value })} /></label>
          <label className="block text-xs text-stone-500">Neighborhood<input className={field} value={p.neighborhood} onChange={(e) => setP({ ...p, neighborhood: e.target.value })} /></label>
          <label className="block text-xs text-stone-500">Mission<textarea rows={3} className={field} value={p.mission} onChange={(e) => setP({ ...p, mission: e.target.value })} /></label>
          <label className="block text-xs text-stone-500">Focus areas (comma separated)<input className={field} value={p.focus_areas.join(", ")} onChange={(e) => setP({ ...p, focus_areas: e.target.value.split(",").map((s) => s.trim()).filter(Boolean) })} /></label>
          <label className="block text-xs text-stone-500">Programs<input className={field} value={p.programs.join(", ")} onChange={(e) => setP({ ...p, programs: e.target.value.split(",").map((s) => s.trim()).filter(Boolean) })} /></label>
          <label className="block text-xs text-stone-500">Needs<input className={field} value={p.needs.join(", ")} onChange={(e) => setP({ ...p, needs: e.target.value.split(",").map((s) => s.trim()).filter(Boolean) })} /></label>
          <button onClick={save} className="rounded-full bg-stone-900 px-5 py-2 text-sm text-white">Publish profile</button>
        </div>
      )}
    </div>
  );
}
