export default function AiNote() {
  return (
    <p className="flex items-center gap-1.5 text-xs leading-4 text-ink/70">
      <svg aria-hidden="true" viewBox="0 0 16 16" className="size-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round">
        <circle cx="8" cy="8" r="6.5" />
        <path d="M8 7.3v3.7M8 5v.01" />
      </svg>
      AI answers can be wrong. Check sources.
    </p>
  );
}
