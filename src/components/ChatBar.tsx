"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useChat, type Message } from "./ChatContext";
import SignalCard from "./SignalCard";

const STARTERS = ["Who works on food insecurity?", "What policy changes should nonprofits watch?", "Which groups need volunteers or funding?"];

/** The chat: across the landing page, then in the right two fifths of the page once a city is picked. Each answer shows its orgs, updates and sources inside the chat. */
export default function ChatBar() {
  const { messages, busy, err, text, setText, send, cityName } = useChat();
  const listRef = useRef<HTMLDivElement>(null);
  const askRef = useRef<HTMLDivElement>(null);
  const seen = useRef(0);
  // Before a city is picked, a separate box asks where the person is. It's added to their question when sent.
  const [place, setPlace] = useState("");

  // Auto-scroll as a search starts and when its answer comes in. The panel scrolls so the latest question shows
  // with its answer below it. On phones, where the chat isn't pinned beside the content, the page follows too.
  useEffect(() => {
    const added = messages.length - seen.current;
    seen.current = messages.length;
    const list = listRef.current;
    const ask = askRef.current;
    if (!list || !ask) return;
    list.scrollTo({ top: Math.max(0, ask.offsetTop - list.offsetTop - 8), behavior: "smooth" });
    // History restored after a refresh arrives all at once: leave the page where it is.
    if (added > 1 || window.innerWidth >= 768) return;
    const r = ask.getBoundingClientRect();
    if (r.top < 80 || r.top > window.innerHeight - 160) {
      window.scrollTo({ top: window.scrollY + r.top - 96, behavior: "smooth" });
    }
  }, [messages, busy]);

  const last = messages.at(-1);
  const lastAsk = messages.findLastIndex((m) => m.role === "user");
  const suggestions = busy ? [] : last ? (last.suggestions ?? []) : STARTERS;
  const askPlace = !cityName && !last?.followUp;

  // Adds the location from the box, unless the question already names it.
  function ask(message: string) {
    const where = place.trim();
    const q = message.trim();
    if (!askPlace || !where || !q || q.toLowerCase().includes(where.toLowerCase())) return send(message);
    send(`${q.replace(/[?.!]+$/, "")} in ${where}?`);
  }

  return (
    <section
      aria-label="Ask CivicPulse"
      className="flex flex-col gap-3 rounded-2xl border-2 border-ink bg-cream p-4 sm:p-5 md:max-h-[calc(100vh-7rem)]"
    >
      <h2 className="font-serif text-2xl leading-tight tracking-[-0.02em]">Find out what&apos;s going on in your community</h2>
      {messages.length > 0 && (
        <div ref={listRef} className="relative max-h-[60vh] min-h-0 flex-1 space-y-5 overflow-y-auto md:max-h-none" aria-live="polite">
          {messages.map((m, i) => (
            <div key={i} ref={i === lastAsk ? askRef : undefined}>
              {m.role === "user" ? (
                <p className="ml-auto w-fit max-w-[85%] whitespace-pre-line rounded-2xl bg-forest px-4 py-2 text-cream">{m.text}</p>
              ) : (
                <Reply m={m} />
              )}
            </div>
          ))}
          {busy && (
            <p className="flex items-center gap-3 text-sm text-ink/70">
              <span aria-hidden="true" className="size-5 shrink-0 animate-spin rounded-full border-[3px] border-sand border-t-forest motion-reduce:[animation-duration:3s]" />
              Looking into it. Searching the live web can take up to a minute…
            </p>
          )}
        </div>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          ask(text);
        }}
        className="flex flex-col gap-2"
      >
        {askPlace && (
          <label className="flex flex-col gap-1 text-sm font-semibold text-ink/80">
            <span>Where are you?</span>
            <input
              value={place}
              onChange={(e) => setPlace(e.target.value)}
              autoComplete="address-level2"
              placeholder="City or town, like Oakland, CA"
              className="min-w-0 flex-1 rounded-lg border border-ink/30 bg-cream px-4 py-2 font-normal placeholder:text-ink/60"
            />
          </label>
        )}
        {askPlace && (
          <label htmlFor="chat-message" className="-mb-1 text-sm font-semibold text-ink/80">
            What do you want to know?
          </label>
        )}
        <div className="flex items-end gap-2">
        {/* Wraps and grows with the text so the prompt and long questions show in full. Enter sends; Shift+Enter adds a line. */}
        <textarea
          id="chat-message"
          aria-label={askPlace ? undefined : "Message"}
          rows={2}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              ask(text);
            }
          }}
          placeholder={last?.followUp ? "Type your answer" : cityName ? `Ask about ${cityName}, or another city` : "For example: homelessness, food access, immigrant rights, youth programs"}
          className="max-h-48 min-h-[3.25rem] min-w-0 flex-1 resize-none rounded-lg border border-ink/30 bg-cream px-4 py-2.5 leading-snug [field-sizing:content] placeholder:text-ink/60"
        />
        <button disabled={busy || !text.trim()} className="btn">
          {busy ? "Working…" : "Send"}
        </button>
        </div>
        {askPlace && !place.trim() && (
          <p className="text-xs text-ink/70">Add your city in the box above or in your question, so we can find groups near you.</p>
        )}
      </form>
      {suggestions.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {suggestions.map((s) => (
            <button key={s} onClick={() => ask(s)} className="rounded-full bg-sand px-3 py-1.5 text-left text-sm font-medium text-ink/75 hover:bg-lilac hover:text-ink">
              {s}
            </button>
          ))}
        </div>
      )}
      {err && <p role="alert" className="text-sm font-medium text-[#b3261e]">{err}</p>}
      <p className="flex items-start gap-1.5 text-xs leading-4 text-ink/70">
        <svg aria-hidden="true" viewBox="0 0 16 16" className="size-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round">
          <circle cx="8" cy="8" r="6.5" />
          <path d="M8 7.3v3.7M8 5v.01" />
        </svg>
        Answers and summaries are written by AI and can be wrong. Check the sources.
      </p>
    </section>
  );
}

/** What CivicPulse is for. Shown under the chat on the landing page, before a city is picked. */
export function AboutBlurb() {
  // Shown only on the landing page, which PageShell decides.
  return (
    <div className="mt-4 space-y-3 px-1 text-sm leading-relaxed text-ink/80">
      <p>
        When something happens in your city, it&apos;s hard to know who to turn to. Ask about any city or issue to see which local groups are
        responding, what they need and how you can help, with sources.
      </p>
    </div>
  );
}

function Reply({ m }: { m: Message }) {
  return (
    <div className="space-y-3">
      <p className="whitespace-pre-line leading-relaxed text-ink">{m.text}</p>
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
      {!!m.signals?.length && (
        <div>
          <div className="mb-1 text-xs font-semibold text-ink/70">Related updates</div>
          <div className="grid gap-3">
            {m.signals.map((s) => (
              <SignalCard key={s.id} s={s} />
            ))}
          </div>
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
