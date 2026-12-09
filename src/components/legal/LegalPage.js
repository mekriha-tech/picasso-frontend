import Link from "next/link";
import Logo from "@/components/Logo";

export const EFFECTIVE_DATE = "8 December 2026";

// How to reach us. The address comes from NEXT_PUBLIC_CONTACT_EMAIL (never from the repository);
// without it the sentence still reads. `lead` is the start of the sentence, e.g. "To ask, ".
export function Contact({ lead }) {
  // Written out in full so Next can inline it at build time.
  const email = process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim();
  if (!email) return <p>{lead}contact the Canvico team.</p>;
  return (
    <p>
      {lead}email{" "}
      <a href={`mailto:${email}`} className="underline underline-offset-2">
        {email}
      </a>
      .
    </p>
  );
}

export function Part({ title, children }) {
  return (
    <section className="mt-10">
      <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
      <div className="mt-3 space-y-3 [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-5">{children}</div>
    </section>
  );
}

export default function LegalPage({ title, children, showDate = true }) {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="mx-auto max-w-2xl px-6 pt-8">
        <Link href="/" className="inline-block">
          <Logo className="h-12" sizes="112px" />
        </Link>
      </header>
      <main className="mx-auto max-w-2xl px-6 py-10 leading-relaxed">
        <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">{title}</h1>
        {showDate && <p className="mt-2 text-sm text-muted-foreground">Effective {EFFECTIVE_DATE}</p>}
        {children}
      </main>
    </div>
  );
}
