export function BrandMark({
  rectClass = 'fill-primary',
  heartClass = 'fill-card',
  crossClass = 'fill-teal',
  textClass = 'text-navy',
  accentClass = 'text-primary',
}) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <svg viewBox="0 0 64 64" className="size-9 shrink-0" aria-hidden="true">
        <rect width="64" height="64" rx="16" className={rectClass} />
        <path
          d="M32 51S13 40 13 26.5C13 20 18 15 24 15c3.4 0 6.3 1.7 8 4.3 1.700-2.600 4.600-4.300 8-4.300 6 0 11 5 11 11.500C51 40 32 51 32 51Z"
          className={heartClass}
        />
        <path
          d="M29 24h6v6h6v6h-6v6h-6v-6h-6v-6h6z"
          className={crossClass}
        />
      </svg>
      <span className={`font-display text-base font-extrabold tracking-tight ${textClass}`}>
        CARE CONNECT <span className={accentClass}>AI</span>
      </span>
    </span>
  );
}
