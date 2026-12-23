import Link from "next/link";
import LegalPage, { Contact, Part } from "@/components/legal/LegalPage";
import { PROTECTION_FAQ, PROTECTION_FAQ_TITLE } from "@/lib/faq";

export const metadata = {
  alternates: { canonical: "/faq" },
  title: "Questions and answers",
  description: "Plain answers for artists about how their work is protected on Canvico.",
};

// DRAFT wording, to be checked by the owner's lawyer. Copy lives in src/lib/faq.js.
export default function FaqPage() {
  return (
    <LegalPage title="Questions and answers" showDate={false}>
      <Part title={PROTECTION_FAQ_TITLE}>
        <div className="space-y-2">
          {PROTECTION_FAQ.map((item) => (
            <details key={item.q} className="rounded-lg border border-border p-4">
              <summary className="cursor-pointer font-medium">{item.q}</summary>
              <div className="mt-2 space-y-2">
                <p>{item.a}</p>
                {item.links && (
                  <p>
                    {item.links.map((l, i) => (
                      <span key={l.href}>
                        {i > 0 && " · "}
                        <Link href={l.href} className="underline underline-offset-2">
                          {l.label}
                        </Link>
                      </span>
                    ))}
                  </p>
                )}
                {item.contact && <Contact lead={item.contact} />}
              </div>
            </details>
          ))}
        </div>
      </Part>
    </LegalPage>
  );
}
