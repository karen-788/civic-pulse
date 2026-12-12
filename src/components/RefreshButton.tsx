"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";

const STEPS = [
  "Tavily is searching this month's SF news…",
  "Tavily is scanning City Hall and Sacramento coverage…",
  "Claude is reading the articles…",
  "Claude is linking stories to organizations…",
  "Adding newly discovered orgs to the directory…",
];

export default function RefreshButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState(0);
  const [msg, setMsg] = useState<string | null>(null);

  async function run() {
    setBusy(true);
    setMsg(null);
    setStep(0);
    const t = setInterval(() => setStep((s) => Math.min(s + 1, STEPS.length - 1)), 6000);
    try {
      const r = await fetch("/api/refresh", { method: "POST" });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      setMsg(`Read ${j.articles} new articles · added ${j.added} signals · discovered ${j.newOrgs} new orgs`);
      router.refresh();
    } catch (e) {
      setMsg(`Error: ${(e as Error).message}`);
    } finally {
      clearInterval(t);
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col items-start gap-1.5 sm:items-end">
      <button
        onClick={run}
        disabled={busy}
        className="rounded-full bg-orange-600 px-5 py-2 text-sm font-medium text-white hover:bg-orange-700 disabled:opacity-60"
      >
        {busy ? "Refreshing…" : "Refresh from the live web"}
      </button>
      <span className="text-xs text-stone-500">{busy ? STEPS[step] : msg}</span>
    </div>
  );
}
