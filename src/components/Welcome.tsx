"use client";
import { usePathname } from "next/navigation";
import { useChat } from "./ChatContext";

/** The landing headline: on the left side on wider screens, above the chat on phones. Only before a city is picked. */
export default function Welcome({ phone = false }: { phone?: boolean }) {
  const { messages, cityName } = useChat();
  const home = usePathname() === "/";
  if (!home || cityName || messages.length > 0) return null;
  return (
    <div className={phone ? "pb-6 pt-2 md:hidden" : "hidden pb-6 md:block md:pt-16"}>
      <h1 className="font-serif text-6xl leading-[0.95] tracking-[-0.03em] sm:text-7xl">
        See who&apos;s helping <em className="block">in your city.</em>
      </h1>
      <p className="mt-6 max-w-md text-lg font-medium text-ink">Ask about local groups, the news and policy affecting them, or what they need.</p>
    </div>
  );
}
