"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { Signal } from "@/lib/db";
import SignalCard from "./SignalCard";

type Message = {
  role: "user" | "assistant";
  text: string;
  followUp?: boolean;
  suggestions?: string[];
  signals?: Signal[];
  // slug is empty for orgs that aren't saved (a city over the daily limit); they link to their own site if known.
  orgs?: { slug: string; name: string; why: string; website?: string | null }[];
  sources?: { title: string; url: string }[];
};

const STARTERS = ["Who works on food insecurity?", "What policy changes should nonprofits watch?", "Which groups need volunteers or funding?"];

export default function ChatBar({ cities }: { cities: Record<string, string> }) {
  const router = useRouter();
  const slug = useSearchParams().get("city") ?? "";
  const cityName = cities[slug] ?? "";
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const lastRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Show a reply from its first line; long answers would otherwise open at the end.
    lastRef.current?.scrollIntoView({ block: messages.at(-1)?.role === "assistant" ? "start" : "nearest" });
  }, [messages, busy]);

  async function send(message: string) {
    if (!message.trim() || busy) return;
    const next: Message[] = [...messages, { role: "user", text: message.trim() }];
    setMessages(next);
    setText("");
    setErr(null);
    setBusy(true);
    try {
      const r = await fetch("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          messages: next.map(({ role, text, followUp }) => ({ role, text, followUp })),
          city: cityName ? slug : undefined,
        }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      setMessages([...next, { ...j, role: "assistant", followUp: j.type === "follow_up" }]);
      if (j.city && j.city.slug !== slug) {
        router.push(`/?city=${j.city.slug}`);
        router.refresh();
      } else if (j.newOrgs) {
        router.refresh();
      }
    } catch (e) {
      // Put the message back so it can be sent again.
      setMessages(messages);
      setText(message);
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const last = messages.at(-1);
  const suggestions = busy ? [] : last ? (last.suggestions ?? []) : STARTERS;

  return (
    <section aria-label="Ask CivicPulse" className="mx-auto max-w-6xl px-4 pt-8 sm:px-6">
      {!cityName && messages.length === 0 && (
        <div className="mx-auto max-w-3xl pb-10 pt-16 text-center sm:pt-24">
          <h1 className="font-serif text-6xl leading-[0.95] tracking-[-0.03em] sm:text-8xl">
            See who&apos;s helping <em className="block">in your city.</em>
          </h1>
          <p className="mx-auto mt-6 max-w-md text-lg font-medium text-ink">Ask about local groups, the news and policy affecting them, or what they need.</p>
        </div>
      )}
      <div className="mx-auto max-w-3xl space-y-3 rounded-2xl border-2 border-ink bg-cream p-4 sm:p-5">
        {messages.length > 0 && (
          <div className="max-h-[60vh] space-y-4 overflow-y-auto" aria-live="polite">
            {messages.map((m, i) => (
              <div key={i} className="scroll-mt-24" ref={i === messages.length - 1 ? lastRef : undefined}>
                {m.role === "user" ? (
                  <p className="ml-auto w-fit max-w-[80%] whitespace-pre-line rounded-2xl bg-forest px-4 py-2 text-cream">{m.text}</p>
                ) : (
                  <Reply m={m} />
                )}
              </div>
            ))}
            {busy && <p className="text-sm text-ink/70">Looking into it. Searching the live web can take up to a minute…</p>}
          </div>
        )}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            send(text);
          }}
          className="flex gap-2"
        >
          <input
            aria-label="Message"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={last?.followUp ? "Type your answer" : cityName ? `Ask about ${cityName}, or another city` : "Ask anything about local groups, news, policy or needs"}
            className="min-w-0 flex-1 rounded-lg border border-ink/30 bg-cream px-4 py-2.5 placeholder:text-ink/60"
          />
          <button disabled={busy || !text.trim()} className="btn">
            {busy ? "Working…" : "Send"}
          </button>
        </form>
        {suggestions.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {suggestions.map((s) => (
              <button key={s} onClick={() => send(s)} className="rounded-full bg-sand px-3 py-1.5 text-left text-sm font-medium text-ink/75 hover:bg-lilac hover:text-ink">
                {s}
              </button>
            ))}
          </div>
        )}
        {err && <p role="alert" className="text-sm font-medium text-[#b3261e]">{err}</p>}
      </div>
    </section>
  );
}

function Reply({ m }: { m: Message }) {
  return (
    <div className="space-y-3">
      <p className="max-w-3xl whitespace-pre-line leading-relaxed text-ink">{m.text}</p>
      {!!m.signals?.length && (
        <div className="grid gap-3 md:grid-cols-2">
          {m.signals.map((s) => (
            <SignalCard key={s.id} s={s} />
          ))}
        </div>
      )}
      {!!m.orgs?.length && (
        <div>
          <div className="mb-1 text-xs font-semibold text-ink/70">Organizations to talk to</div>
          <ul className="space-y-1 text-sm">
            {m.orgs.map((o) => (
              <li key={o.slug || o.name}>
                {o.slug ? (
                  <Link href={`/orgs/${o.slug}`} className="font-medium text-forest hover:underline">{o.name}</Link>
                ) : o.website ? (
                  <a href={o.website} target="_blank" rel="noreferrer" className="font-medium text-forest hover:underline">{o.name}</a>
                ) : (
                  <span className="font-medium text-forest">{o.name}</span>
                )}
                : {o.why}
              </li>
            ))}
          </ul>
        </div>
      )}
      {!!m.sources?.length && (
        <div className="text-xs text-ink/70">
          Sources:{" "}
          {m.sources.map((s, i) => (
            <span key={s.url}>
              {i > 0 && " · "}
              <a href={s.url} target="_blank" rel="noreferrer" className="hover:underline">{s.title}</a>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
