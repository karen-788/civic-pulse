"use client";
import { usePathname } from "next/navigation";
import ChatBar, { AboutBlurb } from "./ChatBar";
import { useChat } from "./ChatContext";
import SectionNav from "./SectionNav";
import Welcome from "./Welcome";

/**
 * Landing page (no city yet): the headline, then the chat across the page, then what the site is for.
 * Everywhere else: sections and their content on the left three fifths, the chat on the right two fifths
 * (half and half on tablets). On phones the chat comes first.
 */
export default function PageShell({ cities, sfSlug, children }: { cities: Record<string, string>; sfSlug: string; children: React.ReactNode }) {
  const { cityName } = useChat();
  const landing = usePathname() === "/" && !cityName;

  if (landing) {
    return (
      <div className="mx-auto max-w-6xl px-4 pb-16 pt-8 sm:px-6">
        <Welcome />
        <div className="mx-auto max-w-3xl">
          <ChatBar />
          <AboutBlurb />
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto grid max-w-7xl gap-8 px-4 py-8 sm:px-6 md:grid-cols-2 md:items-start lg:grid-cols-5">
      <aside className="md:sticky md:top-24 md:order-2 lg:col-span-2">
        <ChatBar />
      </aside>
      <main className="min-w-0 space-y-8 md:order-1 lg:col-span-3">
        <SectionNav cities={cities} sfSlug={sfSlug} />
        {children}
      </main>
    </div>
  );
}
