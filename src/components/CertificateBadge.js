// Every painting bought comes with a certificate of authenticity signed by the artist (owner,
// 2026-12). A plain line beside the price: no popup, no certificate image.
export default function CertificateBadge({ className = "" }) {
  return (
    <p className={`flex items-center gap-2 text-sm text-foreground ${className}`}>
      <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 shrink-0 text-brand" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="9" r="6" />
        <path d="m9.5 9 1.8 1.8L14.8 7.5M8.5 14l-1.5 7 5-2.5 5 2.5-1.5-7" />
      </svg>
      Certificate of authenticity included
    </p>
  );
}
