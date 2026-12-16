/** The CivicPulse mark: a speech bubble with a pulse line running through it. Bubble in ink, pulse in the page's coral orange. */
export default function Logo({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      {/* Bubble, open on the left and right where the pulse line passes through, with a tail at the bottom left */}
      <path
        d="M4.4 15 A16 13 0 0 1 35.6 15 M35.6 21 A16 13 0 0 1 12 29.3 L6 35.5 L8 26.6 A16 13 0 0 1 4.4 21"
        className="stroke-ink"
        strokeWidth="2.8"
      />
      <path d="M1.5 18 H12.5 L15 11 L18.5 25.5 L21.5 7.5 L24.5 22 L26.5 18 H38.5" className="stroke-coral" strokeWidth="2.8" />
    </svg>
  );
}
