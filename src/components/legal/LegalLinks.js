import Link from "next/link";
import ArtistRequestLink from "@/components/ArtistRequestLink";

const link = "underline underline-offset-2 hover:text-foreground";

// The public legal and contact pages, for any footer.
export default function LegalLinks({ className = "" }) {
  return (
    <nav aria-label="Legal" className={`flex flex-wrap gap-x-5 gap-y-2 ${className}`}>
      <Link href="/privacy" className={link}>
        Privacy policy
      </Link>
      <Link href="/terms" className={link}>
        Terms
      </Link>
      <Link href="/refunds" className={link}>
        Cancellation and refunds
      </Link>
      <Link href="/shipping" className={link}>
        Shipping and delivery
      </Link>
      <Link href="/copyright" className={link}>
        Copyright
      </Link>
      <Link href="/faq" className={link}>
        Artist FAQ
      </Link>
      <Link href="/contact" className={link}>
        Contact
      </Link>
      <Link href="/questions" className={link}>
        Ask a question
      </Link>
      <ArtistRequestLink />
    </nav>
  );
}
