/** The landing headline, centered above the full-width chat. */
export default function Welcome() {
  return (
    <div className="mx-auto max-w-3xl pb-10 pt-16 text-center sm:pt-24">
      <h1 className="font-serif text-6xl leading-[0.95] tracking-[-0.03em] sm:text-8xl">
        See who&apos;s helping <em className="block">in your city.</em>
      </h1>
      <p className="mx-auto mt-6 max-w-md text-lg font-medium text-ink">Ask about local groups, the news and policy affecting them, or what they need.</p>
    </div>
  );
}
