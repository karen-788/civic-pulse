"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

const stepsFor = (cityName: string) => [
  `Tavily is searching this month's ${cityName} news…`,
  "Tavily is scanning local and state policy coverage…",
  "Claude is reading the articles…",
  "Claude is finding local organizations…",
  "Adding newly discovered orgs to the directory…",
];

/** `auto` runs the first search for a city nobody has opened before. */
export default function RefreshButton({ city, cityName, auto }: { city: string; cityName: string; auto: boolean }) {
  const steps = stepsFor(cityName);
  const started = useRef(false);
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState(0);
  const [msg, setMsg] = useState<string | null>(null);

  async function run(first = false) {
    setBusy(true);
    setMsg(null);
    setStep(0);
    const t = setInterval(() => setStep((s) => Math.min(s + 1, steps.length - 1)), 6000);
    try {
      const r = await fetch("/api/refresh", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ city, first }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      if (j.skipped) return setMsg("The first search for this city is already running. Reload in a minute.");
      setMsg(`Read ${j.articles} new articles · added ${j.added} signals · discovered ${j.newOrgs} new orgs`);
      router.refresh();
    } catch (e) {
      setMsg(`Error: ${(e as Error).message}`);
    } finally {
      clearInterval(t);
      setBusy(false);
    }
  }

  useEffect(() => {
    if (!auto || started.current) return;
    started.current = true;
     
    run(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="flex flex-col items-start gap-1.5 sm:items-end">
      <button
        onClick={() => run()}
        disabled={busy}
        className="btn"
      >
        {busy ? "Refreshing…" : "Refresh from the live web"}
      </button>
      <span className="text-xs text-ink/70">{busy ? steps[step] : msg}</span>
    </div>
  );
}
