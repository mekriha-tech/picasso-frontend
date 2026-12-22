import Link from "next/link";
import LegalPage, { Contact, Part } from "@/components/legal/LegalPage";

export const metadata = {
  alternates: { canonical: "/contact" },
  title: "Contact",
  description: "How to reach the Canvico team about an order, an artwork or your account.",
};

export default function ContactPage() {
  return (
    <LegalPage title="Contact" showDate={false}>
      <p className="mt-8">We read every message. This is the way to reach us about anything on Canvico.</p>

      <Part title="Get in touch">
        <Contact lead="To reach the Canvico team, " />
        <p>
          Signed in? You can also{" "}
          <Link href="/questions" className="underline underline-offset-2">
            ask a question
          </Link>{" "}
          on the site and read the reply there.
        </p>
      </Part>

      <Part title="What to include">
        <ul>
          <li>For an order: your name and your order details.</li>
          <li>For a damaged or wrong artwork: clear photos of the artwork and its packaging.</li>
          <li>For an account problem: the email address on the account.</li>
        </ul>
        <p>Never send a password or card details. We will never ask for them.</p>
      </Part>

      <Part title="Before you write">
        <p>
          Our{" "}
          <Link href="/refunds" className="underline underline-offset-2">
            Cancellation and refund policy
          </Link>
          ,{" "}
          <Link href="/shipping" className="underline underline-offset-2">
            Shipping and delivery policy
          </Link>{" "}
          and{" "}
          <Link href="/privacy" className="underline underline-offset-2">
            Privacy policy
          </Link>{" "}
          may already answer your question. Artists can also read how we protect their work in the{" "}
          <Link href="/faq" className="underline underline-offset-2">
            questions and answers
          </Link>
          .
        </p>
      </Part>
    </LegalPage>
  );
}
