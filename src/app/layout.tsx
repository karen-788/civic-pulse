import type { Metadata } from "next";
import { EB_Garamond, Figtree } from "next/font/google";
import { Suspense } from "react";
import ChatBar from "@/components/ChatBar";
import Header from "@/components/Header";
import { listCities, SF_SLUG } from "@/lib/db";
import "./globals.css";

// City names come from the database, so nothing here can be prerendered at build time.
export const dynamic = "force-dynamic";

const figtree = Figtree({ variable: "--font-figtree", subsets: ["latin"] });
const garamond = EB_Garamond({ variable: "--font-garamond", subsets: ["latin"], style: ["normal", "italic"] });

export const metadata: Metadata = {
  title: "CivicPulse",
  description: "A living directory of local community organizations, the news and policy affecting them, and what they need.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const cities = Object.fromEntries(listCities().map((c) => [c.slug, c.name]));
  return (
    <html lang="en" className={`${figtree.variable} ${garamond.variable} h-full antialiased`}>
      <body className="min-h-full bg-cream text-ink font-sans">
        <Suspense>
          <Header cities={cities} sfSlug={SF_SLUG} />
          <ChatBar cities={cities} />
        </Suspense>
        <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">{children}</main>
        <footer className="mx-auto max-w-6xl px-6 pb-10 text-xs text-ink/70">
          Live news and policy found with Tavily search, read and linked by Claude.
        </footer>
      </body>
    </html>
  );
}
