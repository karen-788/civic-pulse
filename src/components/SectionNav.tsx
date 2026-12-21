"use client";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

/**
 * Pulse / Organizations / Policy tracker tabs. Shown once a city is picked: in the pinned header on phones, at the top of
 * the left side on larger screens. `className` sets where it shows.
 */
export default function SectionNav({ cities, sfSlug, className = "" }: { cities: Record<string, string>; sfSlug: string; className?: string }) {
  const slug = useSearchParams().get("city") ?? "";
  const pathname = usePathname();
  if (!cities[slug]) return null;
  const nav = [
    ["/", "Pulse"],
    ["/orgs", "Organizations"],
    ...(slug === sfSlug ? [["/policies", "Policy tracker"]] : []),
  ];

  return (
    <nav aria-label="Sections" className={`${className} w-fit max-w-full overflow-x-auto rounded-full bg-sand p-1 text-[13px] font-semibold sm:gap-1 sm:text-sm`}>
      {nav.map(([href, label]) => {
        const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={`${href}?city=${slug}`}
            // PageShell returns to where the person last was on this tab.
            scroll={false}
            aria-current={active ? "page" : undefined}
            className={`shrink-0 whitespace-nowrap rounded-full px-2 py-1 sm:px-3 ${active ? "bg-cream text-ink" : "text-ink/75 hover:text-ink"}`}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
