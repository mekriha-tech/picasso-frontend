import { isMaster } from "@/lib/tier";

// A small seal and "Master Artist", for veteran artists only. Restrained on purpose: no gradient,
// no gold. Pass an artist or an artwork; it renders nothing for anyone else.
export default function MasterBadge({ of, className = "" }) {
  if (!isMaster(of)) return null;
  return (
    <span className={`inline-flex items-center gap-1 text-xs font-medium text-brand ${className}`}>
      <svg aria-hidden="true" viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="9" r="6" />
        <path d="m9.5 9 1.8 1.8L14.8 7.5M8.5 14l-1.5 7 5-2.5 5 2.5-1.5-7" />
      </svg>
      Master Artist
    </span>
  );
}
