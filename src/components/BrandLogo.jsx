export function BrandLogo({ compact = false }) {
  return (
    <div className="flex items-center gap-2.5 select-none">
      <div className="w-8 h-8 rounded-lg bg-primary-container border border-primary/40 flex items-center justify-center shrink-0">
        <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 16L9.5 10.5L13.5 14L20 7" className="text-primary" />
          <path d="M15.5 7H20V11.5" className="text-primary" />
        </svg>
      </div>
      {!compact && (
        <span className="font-display font-bold tracking-tight text-foreground text-base whitespace-nowrap">
          BusinessFlow <span className="text-primary font-semibold">AI</span>
        </span>
      )}
    </div>
  );
}
