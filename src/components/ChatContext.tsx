"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { createContext, useContext, useEffect, useState } from "react";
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
};

type Chat = {
  messages: Message[];
  busy: boolean;
  err: string | null;
  text: string;
  setText: (t: string) => void;
  send: (message: string) => void;
  cityName: string;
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

  return (
    <ChatContext.Provider value={{ messages, busy, err, text, setText, send, cityName }}>
      {children}
    </ChatContext.Provider>
  );
}
