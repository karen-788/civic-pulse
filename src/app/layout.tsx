import type { Metadata } from "next";
import Link from "next/link";
import { Geist } from "next/font/google";
import "./globals.css";

const geist = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "CivicPulse SF",
  description: "A living directory of San Francisco community organizations, the news and policy affecting them, and what they need.",
};

const nav = [
  ["/", "Pulse"],
  ["/orgs", "Organizations"],
  ["/policies", "Policy tracker"],
  ["/funders", "For funders"],
] as const;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${geist.variable} h-full antialiased`}>
      <body className="min-h-full bg-stone-50 text-stone-900 font-sans">
        <header className="border-b border-stone-200 bg-white">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-8 gap-y-2 px-6 py-4">
            <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
              <span className="relative flex h-2.5 w-2.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-orange-400 opacity-60" />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-orange-500" />
              </span>
              CivicPulse <span className="text-orange-600">SF</span>
            </Link>
            <nav className="flex flex-wrap gap-5 text-sm text-stone-600">
              {nav.map(([href, label]) => (
                <Link key={href} href={href} className="hover:text-stone-900">
                  {label}
                </Link>
              ))}
            </nav>
            <Link
              href="/orgs/new"
              className="ml-auto rounded-full bg-stone-900 px-4 py-1.5 text-sm font-medium text-white hover:bg-stone-700"
            >
              Add your org
            </Link>
          </div>
        </header>
        <main className="mx-auto max-w-6xl px-6 py-8">{children}</main>
        <footer className="mx-auto max-w-6xl px-6 pb-10 text-xs text-stone-500">
          Live news and policy found with Tavily search and extract, read and linked by Claude.
        </footer>
      </body>
    </html>
  );
}
