"use client";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import Logo from "./Logo";
import SectionNav from "./SectionNav";

/**
 * Logo, city and About, pinned to the top. On phones the Pulse / Organizations / Policy tabs sit in it too, so they stay in
 * reach while scrolling; on larger screens they're at the top of the left side of the page (SectionNav in PageShell).
 */
export default function Header({ cities, sfSlug }: { cities: Record<string, string>; sfSlug: string }) {
  const slug = useSearchParams().get("city") ?? "";
  const pathname = usePathname();
  const name = cities[slug];
  const q = name ? `?city=${slug}` : "";

  return (
    <header style={{ viewTransitionName: "site-header" }} className="sticky top-0 z-20 bg-cream px-4 pb-1 pt-3 sm:px-6">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-xl border border-sand bg-cream px-3 py-2 sm:gap-x-8 sm:px-5 sm:py-3">
        <Link href="/" aria-label="CivicPulse home" className="flex min-w-0 flex-1 items-center gap-2 text-lg font-bold tracking-tight">
          <Logo className="h-8 w-8 shrink-0" />
          <span className="shrink-0">
            Civic <span className="text-coral">Pulse</span>
          </span>
          {name && <span className="truncate font-serif text-xl font-normal italic">{name}</span>}
        </Link>
        <Link
          href={`/about${q}`}
          aria-current={pathname === "/about" ? "page" : undefined}
          className={`shrink-0 rounded-full px-3 py-1 text-[13px] font-semibold sm:text-sm ${pathname === "/about" ? "bg-sand text-ink" : "text-ink/75 hover:text-ink"}`}
        >
          About
        </Link>
        {name && (
          <div className="basis-full md:hidden">
            <SectionNav cities={cities} sfSlug={sfSlug} className="flex" />
          </div>
        )}
      </div>
    </header>
  );
}
