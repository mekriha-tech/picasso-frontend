import Link from "next/link";
import LegalPage, { Contact, Part } from "@/components/legal/LegalPage";

export const metadata = {
  alternates: { canonical: "/shipping" },
  title: "Shipping and delivery policy",
  description: "How Canvico arranges shipping and delivery of original artworks.",
};

// DRAFT policy: wording is deliberately general until the business facts are confirmed.
export default function ShippingPage() {
  return (
    <LegalPage title="Shipping and delivery policy">
      <p className="mt-8">
        This page says how artworks bought on Canvico reach you. It works together with our{" "}
        <Link href="/terms" className="underline underline-offset-2">
          Terms
        </Link>{" "}
        and our{" "}
        <Link href="/refunds" className="underline underline-offset-2">
          Cancellation and refund policy
        </Link>
        .
      </p>

      <Part title="Where we deliver">
        <p>
          Orders placed on Canvico are delivered to addresses in India. You give your delivery name, phone number and
          address when you place the order. Please check them carefully: we ship to what you enter.
        </p>
        <p>
          Outside India? An order to an overseas address starts with a shipping quote. On the artwork’s page, choose
          “Request a shipping quote” and give the delivery address. We work out the shipping for that order and tell
          you the price, and you decide whether to go ahead. Asking costs nothing, and if we cannot ship to your
          country we will say so.
        </p>
      </Part>

      <Part title="Who arranges shipping">
        <p>
          Canvico arranges the packing and shipping of your artwork once your payment is received. Artworks are
          handled with care and packed for transport.
        </p>
        <p>A certificate of authenticity signed by the artist is included with each painting bought.</p>
      </Part>

      <Part title="Delivery times">
        <p>
          For orders delivered in India, delivery times depend on the artwork, how it has to be packed and where it is going, so we cannot give one
          time for every order. We will keep you informed about your order, and its status is shown under My orders in
          your account.
        </p>
      </Part>

      <Part title="Cost">
        <p>
          Shipping within India is included in the price of the artwork. The price shown is the total you pay: there
          is no separate shipping charge. This does not cover delivery outside India.
        </p>
        <p>
          Outside India, the shipping is quoted separately for each order and added to the price. The artwork and the
          shipping are paid in Indian rupees. Import duties, customs fees and local taxes in the country of delivery
          are not included and are yours to pay.
        </p>
      </Part>

      <Part title="When your artwork arrives">
        <ul>
          <li>Open the package soon after it arrives and check the artwork.</li>
          <li>If it is damaged or not as described, follow our refund policy and send us photos of the artwork and the packaging.</li>
          <li>Keep the packaging until any problem is settled.</li>
        </ul>
      </Part>

      <Part title="Contact us">
        <Contact lead="With questions about shipping or a delivery, " />
      </Part>
    </LegalPage>
  );
}
