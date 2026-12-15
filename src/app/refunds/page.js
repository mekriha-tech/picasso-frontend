import Link from "next/link";
import LegalPage, { Contact, Part } from "@/components/legal/LegalPage";

export const metadata = {
  alternates: { canonical: "/refunds" },
  title: "Cancellation and refund policy",
  description: "When an order can be cancelled or refunded on Canvico, and how to ask.",
};

// DRAFT policy: wording is deliberately general until the business facts are confirmed.
export default function RefundsPage() {
  return (
    <LegalPage title="Cancellation and refund policy">
      <p className="mt-8">
        Canvico sells original artworks made by the artists on the site. Prices are in Indian rupees (INR). This page
        says when an order can be cancelled or refunded. It works together with our{" "}
        <Link href="/terms" className="underline underline-offset-2">
          Terms
        </Link>{" "}
        and our{" "}
        <Link href="/shipping" className="underline underline-offset-2">
          Shipping and delivery policy
        </Link>
        .
      </p>

      <Part title="Original, one-of-a-kind work">
        <p>
          Each artwork is an original, usually the only one of its kind. For that reason we do not accept returns or
          exchanges because you have changed your mind.
        </p>
      </Part>

      <Part title="Damaged or not as described">
        <p>
          If your artwork arrives damaged in transit, or is not as it was described on its page, tell us soon after it
          is delivered. Please include:
        </p>
        <ul>
          <li>your order details,</li>
          <li>clear photos of the artwork, and</li>
          <li>photos of the packaging.</li>
        </ul>
        <p>
          We will look at what you send and tell you what we can do. Keep the artwork and its packaging until we have
          replied.
        </p>
      </Part>

      <Part title="Cancelling an order">
        <p>
          An order is not confirmed until payment is received. If you do not pay, nothing is charged and the artwork is
          released again after a short time.
        </p>
        <p>
          To cancel an order you have already paid for, contact us as soon as you can. Whether it can still be cancelled
          depends on how far arrangements for the artwork have gone.
        </p>
      </Part>

      <Part title="How refunds are paid">
        <p>
          When we agree to a refund, it goes back to the payment method you used. The time it takes to appear depends
          on the payment provider and your bank.
        </p>
        <p>
          The price shown for an artwork is the total you pay, with shipping within India included, so a refund is
          for that amount.
        </p>
        <p>
          For an order sent outside India, the amount you paid includes the shipping we quoted for it. Please contact
          us before sending anything back, and we will tell you how to proceed.
        </p>
        <p>
          If money has left your account but your order does not show as paid, contact us with your order details
          rather than paying again.
        </p>
      </Part>

      <Part title="Contact us">
        <Contact lead="To report a problem or ask about an order, " />
        <p>
          More on our{" "}
          <Link href="/contact" className="underline underline-offset-2">
            contact page
          </Link>
          .
        </p>
      </Part>
    </LegalPage>
  );
}
