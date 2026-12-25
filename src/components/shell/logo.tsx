export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 512 512" fill="none" className={className} aria-hidden="true">
      <path
        d="M96 340 L208 198 L286 292 L416 132"
        stroke="var(--brand)"
        strokeWidth="46"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </svg>
  );
}

export function Logo({ withWordmark = true }: { withWordmark?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <LogoMark className="h-6 w-6" />
      {withWordmark && (
        <span className="text-[15px] font-semibold tracking-tight">Milemark</span>
      )}
    </span>
  );
}