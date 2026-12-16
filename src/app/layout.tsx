import type { Metadata } from "next";
import { EB_Garamond, Figtree } from "next/font/google";
import { Suspense } from "react";
import ChatBar, { AboutBlurb } from "@/components/ChatBar";
import { ChatProvider } from "@/components/ChatContext";
import Header from "@/components/Header";
import SectionNav from "@/components/SectionNav";
import Welcome from "@/components/Welcome";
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
          <Header cities={cities} />
          <ChatProvider cities={cities}>
            {/* Sections and their content take the left three fifths, the chat the right two fifths (half and half on tablets). On phones the chat comes first. */}
            <div className="mx-auto grid max-w-7xl gap-8 px-4 py-8 sm:px-6 md:grid-cols-2 md:items-start lg:grid-cols-5">
              <aside className="md:sticky md:top-24 md:order-2 lg:col-span-2">
                <Welcome phone />
                <ChatBar />
                <AboutBlurb />
              </aside>
              <main className="min-w-0 space-y-8 md:order-1 lg:col-span-3">
                <SectionNav cities={cities} sfSlug={SF_SLUG} />
                <Welcome />
                {children}
              </main>
            </div>
          </ChatProvider>
        </Suspense>
      </body>
    </html>
  );
}
