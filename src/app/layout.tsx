import type { Metadata } from "next";
import { EB_Garamond, Figtree } from "next/font/google";
import { Suspense } from "react";
import { ChatProvider } from "@/components/ChatContext";
import Header from "@/components/Header";
import PageShell from "@/components/PageShell";
import { listCities, SF_SLUG } from "@/lib/db";
import "./globals.css";

// City names come from the database, so nothing here can be prerendered at build time.
export const dynamic = "force-dynamic";

const figtree = Figtree({ variable: "--font-figtree", subsets: ["latin"] });
const garamond = EB_Garamond({ variable: "--font-garamond", subsets: ["latin"], style: ["normal", "italic"] });

export const metadata: Metadata = {
  title: "CivicPulse",
  description: "Find local community organizations, the news and policy affecting them, and what they need.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const cities = Object.fromEntries(listCities().map((c) => [c.slug, c.name]));
  return (
    <html lang="en" className={`${figtree.variable} ${garamond.variable} h-full antialiased`}>
      <body className="min-h-full bg-cream text-ink font-sans">
        <Suspense>
          <Header cities={cities} sfSlug={SF_SLUG} />
          {/* Phones only, on every page. Not part of the pinned header, so it scrolls away. */}
          <p className="px-4 pt-1 text-center text-xs text-ink/60 md:hidden">CivicPulse is best viewed on desktop.</p>
          <ChatProvider cities={cities}>
            <PageShell cities={cities} sfSlug={SF_SLUG}>
              {children}
            </PageShell>
          </ChatProvider>
        </Suspense>
      </body>
    </html>
  );
}
