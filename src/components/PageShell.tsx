"use client";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState, ViewTransition } from "react";
import ChatBar from "./ChatBar";
import { useChat } from "./ChatContext";
import SectionNav from "./SectionNav";
import Start from "./Start";

/**
 * Landing page (no city yet): one question at a time, the city and then what to know about it, then the chat.
 * Everywhere else: sections and their content on the left three fifths, the chat on the right two fifths
 * (half and half on tablets). On phones the chat comes first.
 * Going from the landing page to a city's results animates: the chat glides into place and
 * the results fade in. Changing section or city, and new results arriving, crossfade the left side only. Chat messages
 * appear without animation (view transitions; browsers without them just switch).
 */
export default function PageShell({ cities, sfSlug, children }: { cities: Record<string, string>; sfSlug: string; children: React.ReactNode }) {
  const { cityName, chatting } = useChat();
  const pathname = usePathname();
  const slug = useSearchParams().get("city") ?? "";
  const landing = pathname === "/" && !cityName;
  const wasLanding = useRef(landing);

  // Leaving the landing page for a city's results: start the results at the top, before the new page is shown.
  useLayoutEffect(() => {
    if (wasLanding.current && !landing) window.scrollTo({ top: 0, behavior: "instant" });
    wasLanding.current = landing;
  }, [landing]);

  // Switching between Pulse, Organizations and Policy tracker for the same city returns to where the person last was on
  // that tab. A tab not opened yet starts at the top. Positions are kept for this visit only.
  const page = `${pathname}?${slug}`;
  const spots = useRef(new Map<string, number>());
  const lastPage = useRef({ page, pathname, slug });
  useEffect(() => {
    const save = () => spots.current.set(page, window.scrollY);
    window.addEventListener("scroll", save, { passive: true });
    return () => window.removeEventListener("scroll", save);
  }, [page]);
  useEffect(() => {
    const before = lastPage.current;
    lastPage.current = { page, pathname, slug };
    const isSection = (p: string) => p === "/" || p === "/orgs" || p === "/policies";
    if (before.page === page || before.slug !== slug || !slug || !isSection(before.pathname) || !isSection(pathname)) return;
    const spot = spots.current.get(page) ?? 0;
    // The new tab can take a moment to appear (it crossfades in), so wait until it's there and tall enough.
    const ready = pathname === "/" ? "pulse-stats" : pathname === "/orgs" ? "results-start" : "results";
    let tries = 0;
    const timer = setInterval(() => {
      const there = document.getElementById(ready) && document.documentElement.scrollHeight - window.innerHeight >= spot;
      if (there || ++tries > 120) {
        clearInterval(timer);
        window.scrollTo({ top: spot, behavior: "instant" });
      }
    }, 25);
    return () => clearInterval(timer);
  }, [page, pathname, slug]);

  if (landing) {
    return (
      <div className="mx-auto max-w-6xl px-4 pb-6 pt-4 sm:px-6">
        {chatting ? (
          <div className="mx-auto flex min-h-[70vh] max-w-3xl flex-col justify-center">
            <ViewTransition name="chat-panel" share="vt-morph" default="none">
              <div>
                <ChatBar />
              </div>
            </ViewTransition>
          </div>
        ) : (
          <Start />
        )}
      </div>
    );
  }

  return (
    <div className="mx-auto grid max-w-7xl gap-8 px-4 pb-8 pt-3 sm:px-6 md:grid-cols-2 md:pt-8 md:items-start lg:grid-cols-5">
      <aside className="md:sticky md:top-24 md:order-2 lg:col-span-2">
        <ViewTransition name="chat-panel" share="vt-morph" default="none">
          <div>
            <ChatBar />
          </div>
        </ViewTransition>
      </aside>
      <ViewTransition enter="vt-fade-up" default="none">
        <main id="results" className="min-w-0 scroll-mt-32 space-y-8 md:order-1 lg:col-span-3">
          <SectionNav cities={cities} sfSlug={sfSlug} className="hidden md:flex" />
          <ViewTransition key={`${pathname}?${slug}`} name="page-content" share="vt-swap" update="vt-swap" default="none">
            <div>{children}</div>
          </ViewTransition>
        </main>
      </ViewTransition>
      <JumpToResults />
    </div>
  );
}

/**
 * Phones only: the chat comes first and can fill the screen, so a button at the bottom says what's further down and
 * scrolls there. It hides once the results are on screen.
 */
function JumpToResults() {
  const { messages, cityName } = useChat();
  const pathname = usePathname();
  const slug = useSearchParams().get("city") ?? "";
  const [hidden, setHidden] = useState(true);

  useEffect(() => {
    const check = () => {
      const top = document.getElementById("results")?.getBoundingClientRect().top;
      setHidden(top === undefined || top < window.innerHeight - 120);
    };
    check();
    window.addEventListener("scroll", check, { passive: true });
    window.addEventListener("resize", check);
    return () => {
      window.removeEventListener("scroll", check);
      window.removeEventListener("resize", check);
    };
  }, [messages, pathname, slug]);

  const answered = messages.some((m) => m.role === "assistant" && !m.followUp && m.city?.slug === slug);
  const label =
    pathname === "/"
      ? answered
        ? "News related to your question"
        : `What's happening in ${cityName}`
      : pathname.startsWith("/orgs")
        ? answered
          ? "Organizations related to your question"
          : `Organizations in ${cityName}`
        : pathname.startsWith("/policies")
          ? "Policy tracker"
          : null;
  if (!label || !cityName || hidden) return null;

  return (
    <button
      onClick={() => document.getElementById("results")?.scrollIntoView({ behavior: "smooth", block: "start" })}
      className="fixed inset-x-0 bottom-4 z-20 mx-auto flex w-fit max-w-[calc(100%-2rem)] items-center gap-2 rounded-full bg-forest px-4 py-2.5 text-sm font-semibold text-cream shadow-lg md:hidden"
    >
      <svg aria-hidden="true" viewBox="0 0 20 20" className="size-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M10 4v12M5 11l5 5 5-5" />
      </svg>
      {label}
    </button>
  );
}
