"use client";
import { usePathname, useSearchParams } from "next/navigation";
import { useLayoutEffect, useRef, ViewTransition } from "react";
import ChatBar, { AboutBlurb } from "./ChatBar";
import { useChat } from "./ChatContext";
import SectionNav from "./SectionNav";
import Welcome from "./Welcome";

/**
 * Landing page (no city yet): the headline, then the chat across the page, then what the site is for.
 * Everywhere else: sections and their content on the left three fifths, the chat on the right two fifths
 * (half and half on tablets). On phones the chat comes first.
 * Going from the landing page to a city's results animates: the chat glides into place, the headline fades out
 * and the results fade in. Changing section or city, and new results arriving, crossfade the left side only. Chat messages
 * appear without animation (view transitions; browsers without them just switch).
 */
export default function PageShell({ cities, sfSlug, children }: { cities: Record<string, string>; sfSlug: string; children: React.ReactNode }) {
  const { cityName } = useChat();
  const pathname = usePathname();
  const slug = useSearchParams().get("city") ?? "";
  const landing = pathname === "/" && !cityName;
  const wasLanding = useRef(landing);

  // Leaving the landing page for a city's results: start the results at the top, before the new page is shown.
  useLayoutEffect(() => {
    if (wasLanding.current && !landing) window.scrollTo({ top: 0, behavior: "instant" });
    wasLanding.current = landing;
  }, [landing]);

  if (landing) {
    return (
      <div className="mx-auto max-w-6xl px-4 pb-16 pt-8 sm:px-6">
        <ViewTransition exit="vt-fade-out" default="none">
          <div>
            <Welcome />
          </div>
        </ViewTransition>
        <div className="mx-auto max-w-3xl">
          <ViewTransition name="chat-panel" share="vt-morph" default="none">
            <div>
              <ChatBar />
            </div>
          </ViewTransition>
          <ViewTransition exit="vt-fade-out" default="none">
            <div>
              <AboutBlurb />
            </div>
          </ViewTransition>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto grid max-w-7xl gap-8 px-4 py-8 sm:px-6 md:grid-cols-2 md:items-start lg:grid-cols-5">
      <aside className="md:sticky md:top-24 md:order-2 lg:col-span-2">
        <ViewTransition name="chat-panel" share="vt-morph" default="none">
          <div>
            <ChatBar />
          </div>
        </ViewTransition>
      </aside>
      <ViewTransition enter="vt-fade-up" default="none">
        <main className="min-w-0 space-y-8 md:order-1 lg:col-span-3">
          <SectionNav cities={cities} sfSlug={sfSlug} />
          <ViewTransition key={`${pathname}?${slug}`} name="page-content" share="vt-swap" update="vt-swap" default="none">
            <div>{children}</div>
          </ViewTransition>
        </main>
      </ViewTransition>
    </div>
  );
}
