import Link from "next/link";

const link = "underline underline-offset-2 hover:text-foreground";

// Shown where an account is created or signed into.
export default function ConsentNote({ className = "" }) {
  return (
    <p className={`text-center text-xs text-muted-foreground ${className}`}>
      By continuing you agree to our{" "}
      <Link href="/terms" className={link}>
        Terms
      </Link>{" "}
      and{" "}
      <Link href="/privacy" className={link}>
        Privacy policy
      </Link>
      .
    </p>
  );
}
