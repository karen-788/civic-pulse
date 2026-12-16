"use client";
import { useRouter } from "next/navigation";
import { startTransition, useEffect, useRef, useState } from "react";

const stepsFor = (cityName: string) => [
  `Searching this month's ${cityName} news…`,
  "Scanning local and state policy coverage…",
  "Reading the articles…",
  "Finding local organizations…",
  "Adding newly discovered organizations…",
];

/** `auto` runs the first search for a city nobody has opened before. `empty` means there are no stories to show yet. */
export default function FirstSearch({ city, cityName, auto, empty }: { city: string; cityName: string; auto: boolean; empty: boolean }) {
  const steps = stepsFor(cityName);
  const started = useRef(false);
  const router = useRouter();
  const [busy, setBusy] = useState(auto);
  const [step, setStep] = useState(0);
  const [msg, setMsg] = useState<string | null>(null);

  async function run() {
    const t = setInterval(() => setStep((s) => Math.min(s + 1, steps.length - 1)), 6000);
    let note: string | null = null;
    try {
      const r = await fetch("/api/refresh", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ city, first: true }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      if (j.skipped) note = `The first search for ${cityName} is already running. Reload in a minute.`;
    } catch (e) {
      note = `${(e as Error).message} Reload the page to try again.`;
    } finally {
      clearInterval(t);
    }
    // One transition, so the spinner fades straight into the results.
    startTransition(() => {
      setBusy(false);
      setMsg(note);
      if (!note) router.refresh();
    });
  }

  useEffect(() => {
    if (!auto || started.current) return;
    started.current = true;
    run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!busy && !msg && !empty) return null;
  return (
    <div role="status" className="flex flex-col items-center gap-4 rounded-2xl border border-dashed border-ink/30 p-10 text-center text-ink/70">
      {busy && <span aria-hidden="true" className="h-10 w-10 animate-spin rounded-full border-4 border-sand border-t-forest motion-reduce:[animation-duration:3s]" />}
      <p className="text-sm">{busy ? steps[step] : (msg ?? `No recent news or policy found for ${cityName} yet. Try asking in the chat.`)}</p>
    </div>
  );
}
