"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import type { Signal } from "@/lib/db";

export type Message = {
  role: "user" | "assistant";
  text: string;
  followUp?: boolean;
  suggestions?: string[];
  signals?: Signal[];
  // slug is empty for orgs that aren't saved (a city over the daily limit); they link to their own site if known.
  orgs?: { slug: string; name: string; why: string; website?: string | null }[];
  sources?: { title: string; url: string }[];
  /** Every story on the city page related to the question, most relevant first. */
  relatedIds?: number[];
  /** False when the answer came before the city had any stories; the page then matches them once they're in. */
  matched?: boolean;
  /** The city page the answer belongs to. Null or missing for questions and cities that aren't saved. */
  city?: { slug: string; name: string } | null;
};

type Chat = {
  messages: Message[];
  busy: boolean;
  err: string | null;
  text: string;
  setText: (t: string) => void;
  send: (message: string) => void;
  cityName: string;
  /** On the landing page: show the conversation instead of the opening question. */
  chatting: boolean;
  /** Matches the city's stories to the answer at `at`, which came before they were found. Runs once per answer. */
  matchStories: (at: number, question: string) => void;
};

const ChatContext = createContext<Chat | null>(null);

// The conversation is kept in this tab's session storage, so a refresh keeps it and closing the tab clears it.
const STORAGE_KEY = "civicpulse-chat";

export function useChat() {
  const c = useContext(ChatContext);
  if (!c) throw new Error("useChat must be used inside ChatProvider");
  return c;
}

/** Chat state, shared by the chat panel and the landing-page extras around it. */
export function ChatProvider({ cities, children }: { cities: Record<string, string>; children: React.ReactNode }) {
  const router = useRouter();
  const slug = useSearchParams().get("city") ?? "";
  const cityName = cities[slug] ?? "";
  // Whether something was asked on this page. Starts over on every page, so going home shows the opening question again.
  const page = `${usePathname()}?${slug}`;
  const [asked, setAsked] = useState({ page, yes: false });
  if (asked.page !== page) setAsked({ page, yes: false });
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [restored, setRestored] = useState(false);

  // Restore after the first render, not during it, so the server and browser render the same page.
  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? "[]");
      // eslint-disable-next-line react-hooks/set-state-in-effect -- loading saved history once, on mount
      if (Array.isArray(saved) && saved.length) setMessages(saved);
    } catch {
      sessionStorage.removeItem(STORAGE_KEY);
    }
    setRestored(true);
  }, []);

  useEffect(() => {
    // Skip the empty first render, which would overwrite the saved chat before it's restored.
    if (!restored) return;
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(messages));
    } catch {
      // Storage full or blocked: the chat still works, it just won't survive a refresh.
    }
  }, [messages, restored]);

  // The chat lives only in this tab: closing it or leaving the site loses it, so ask first. Links within the site don't trigger this.
  const hasChat = messages.some((m) => m.role === "user");
  useEffect(() => {
    if (!hasChat) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [hasChat]);

  async function send(message: string) {
    if (!message.trim() || busy) return;
    const next: Message[] = [...messages, { role: "user", text: message.trim() }];
    setMessages(next);
    setText("");
    setErr(null);
    setBusy(true);
    setAsked({ page, yes: true });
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
      } else {
        if (j.newOrgs) router.refresh();
        // A new answer on the results page: bring the big numbers back into view (not the very top).
        // Phones skip this, since the chat sits above the results there and the answer would scroll away.
        const stats = document.getElementById("pulse-stats");
        if (stats && window.innerWidth >= 768) stats.scrollIntoView({ behavior: "smooth", block: "start" });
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

  const matching = useRef(new Set<number>());
  async function matchStories(at: number, question: string) {
    const m = messages[at];
    if (!m?.city || m.matched !== false || matching.current.has(at)) return;
    matching.current.add(at);
    let found: Pick<Message, "signals" | "relatedIds"> = {};
    try {
      const r = await fetch("/api/match", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ city: m.city.slug, question, answer: m.text }),
      });
      if (r.ok) found = await r.json();
    } catch {
      // The page falls back to matching words from the question.
    }
    // Marked done either way, so a failure doesn't retry on every render.
    setMessages((ms) => ms.map((x, i) => (i === at && x.text === m.text ? { ...x, ...found, matched: true } : x)));
  }

  // Answers with a city are read on that city's page; anything else (like "Which Springfield?") continues here.
  const last = messages.at(-1);
  const chatting = asked.yes || (!!last && !last.city);

  return (
    <ChatContext.Provider value={{ messages, busy, err, text, setText, send, cityName, chatting, matchStories }}>
      {children}
    </ChatContext.Provider>
  );
}
