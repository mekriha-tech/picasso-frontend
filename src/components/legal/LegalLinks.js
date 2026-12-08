import Link from "next/link";

const link = "underline underline-offset-2 hover:text-foreground";

// The two public legal pages, for any footer.
export default function LegalLinks({ className = "" }) {
  return (
    <nav aria-label="Legal" className={`flex flex-wrap gap-x-5 gap-y-2 ${className}`}>
      <Link href="/privacy" className={link}>
        Privacy policy
      </Link>
      <Link href="/terms" className={link}>
        Terms
      </Link>
    </nav>
  );
}
