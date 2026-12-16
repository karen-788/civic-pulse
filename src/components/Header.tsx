"use client";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import Logo from "./Logo";

/** Logo, city and About. The Pulse / Organizations / Policy tabs sit on the left side of the page (SectionNav). */
export default function Header({ cities }: { cities: Record<string, string> }) {
  const slug = useSearchParams().get("city") ?? "";
  const pathname = usePathname();
  const name = cities[slug];
  const q = name ? `?city=${slug}` : "";

  return (
    <header style={{ viewTransitionName: "site-header" }} className="z-10 px-4 pt-3 sm:sticky sm:top-0 sm:px-6">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-8 gap-y-2 rounded-xl border border-sand bg-cream px-3 py-3 sm:px-5">
        <Link href="/" aria-label="CivicPulse home" className="flex items-center gap-2 text-lg font-bold tracking-tight">
          <Logo className="h-8 w-8 shrink-0" />
          <span>
            Civic <span className="text-coral">Pulse</span>
          </span>
          {name && <span className="font-serif text-xl font-normal italic">{name}</span>}
        </Link>
        <Link
          href={`/about${q}`}
          aria-current={pathname === "/about" ? "page" : undefined}
          className={`rounded-full px-3 py-1 text-[13px] font-semibold sm:text-sm ${pathname === "/about" ? "bg-sand text-ink" : "text-ink/75 hover:text-ink"}`}
        >
          About
        </Link>
      </div>
    </header>
  );
}
