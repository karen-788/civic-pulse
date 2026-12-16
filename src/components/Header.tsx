"use client";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

export default function Header({ cities, sfSlug }: { cities: Record<string, string>; sfSlug: string }) {
  const slug = useSearchParams().get("city") ?? "";
  const pathname = usePathname();
  const name = cities[slug];
  const nav = [
    ["/", "Pulse"],
    ["/orgs", "Organizations"],
    ...(slug === sfSlug ? [["/policies", "Policy tracker"]] : []),
    ["/funders", "For funders"],
  ];
  const q = name ? `?city=${slug}` : "";

  return (
    <header className="z-10 px-4 pt-3 sm:sticky sm:top-0 sm:px-6">
      <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-x-8 gap-y-2 rounded-xl border border-sand bg-cream px-3 py-3 sm:px-5">
        <Link href={`/${q}`} className="flex items-center gap-2 text-lg font-bold tracking-tight">
          <span className="h-2.5 w-2.5 rounded-full bg-coral" />
          CivicPulse {name && <span className="font-serif text-xl font-normal italic">{name}</span>}
        </Link>
        {name && (
          <nav className="flex max-w-full overflow-x-auto rounded-full bg-sand p-1 text-[13px] font-semibold sm:gap-1 sm:text-sm">
            {nav.map(([href, label]) => {
              const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
              return (
                <Link
                  key={href}
                  href={`${href}${q}`}
                  aria-current={active ? "page" : undefined}
                  className={`shrink-0 whitespace-nowrap rounded-full px-2 py-1 sm:px-3 ${active ? "bg-cream text-ink" : "text-ink/75 hover:text-ink"}`}
                >
                  {label}
                </Link>
              );
            })}
          </nav>
        )}
      </div>
    </header>
  );
}
