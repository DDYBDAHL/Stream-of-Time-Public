export interface StreamCrestProps {
  className?: string;
}

/** Theme-aware Stream of Time emblem using CSS variables so dark/OLED themes match seamlessly. */
export function StreamCrest({ className = "size-8 shrink-0 rounded-lg border border-border" }: StreamCrestProps) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <rect width="32" height="32" rx="7" fill="var(--bg-chrome)" />
      <rect x="3" y="20" width="26" height="2.4" rx="0.5" fill="var(--stream-bar)" />
      <rect x="6" y="12" width="2" height="8" fill="var(--accent)" />
      <rect x="12" y="9" width="2" height="11" fill="var(--text-primary)" />
      <rect x="18" y="13" width="2" height="7" fill="var(--band-patriarchs-accent)" />
      <rect x="24" y="11" width="2" height="9" fill="var(--band-israel-accent)" />
    </svg>
  );
}
