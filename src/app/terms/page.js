import Link from "next/link";
import LegalPage, { Contact, Part } from "@/components/legal/LegalPage";

export const metadata = {
  alternates: { canonical: "/terms" },
  title: "Terms",
  description: "The terms for browsing Canvico, holding an account and showing work as an artist.",
};

export default function TermsPage() {
  return (
    <LegalPage title="Terms of use">
      <p className="mt-8">
        These terms apply when you use Canvico, an online gallery of original art. By using the site you agree to them.
        Our{" "}
        <Link href="/privacy" className="underline underline-offset-2">
          privacy policy
        </Link>{" "}
        says how we handle your information.
      </p>

      <Part title="Browsing">
        <p>
          You may look at the site for your own enjoyment. Artworks, images and text belong to the artists or to
          Canvico. Do not copy, resell or reuse them without the owner’s permission.
        </p>
        <p>
          Artists keep the copyright in their work. Images on Canvico are shown for viewing only. You may not copy,
          download, scrape or use them, or the text on the site, to train or feed an AI system, without written
          permission from the owner. More on our{" "}
          <Link href="/copyright" className="underline underline-offset-2">
            copyright page
          </Link>
          , which also says how to report a copyright problem.
        </p>
      </Part>

      <Part title="Buying">
        <p>
          You can buy an artwork that is shown as for sale by placing an order and paying on the site. Prices are in
          Indian rupees (INR), and payments are handled by our payment provider, so we do not see or keep your card
          details.
        </p>
        <ul>
          <li>Each artwork is usually one of a kind. Once it is reserved for another buyer or sold, it is not available.</li>
          <li>The price shown is the total you pay. Shipping within India is included, with no separate shipping charge.</li>
          <li>
            Outside India, shipping is quoted for each order and added to the price. Import duties and local taxes are
            not included and are yours to pay.
          </li>
          <li>An order is confirmed only when your payment has been received.</li>
          <li>
            Canvico arranges delivery, as set out in our{" "}
            <Link href="/shipping" className="underline underline-offset-2">
              Shipping and delivery policy
            </Link>
            .
          </li>
          <li>
            Cancellations and refunds are covered by our{" "}
            <Link href="/refunds" className="underline underline-offset-2">
              Cancellation and refund policy
            </Link>
            .
          </li>
        </ul>
      </Part>

      <Part title="Accounts">
        <ul>
          <li>Give accurate details and keep your password to yourself.</li>
          <li>You are responsible for what is done with your account.</li>
          <li>We may deactivate an account that breaks these terms or puts others or the site at risk.</li>
        </ul>
      </Part>

      <Part title="Artists">
        <ul>
          <li>Show only work you made, or that you have the right to show, and describe it honestly.</li>
          <li>You keep the rights to your work.</li>
          <li>
            You allow us to store, resize and display what you upload so that we can show it on Canvico. You can ask us
            to take it down.
          </li>
        </ul>
      </Part>

      <Part title="Use the site fairly">
        <p>
          Do not upload anything unlawful, harmful or that infringes someone else’s rights, and do not try to break
          into, overload or scrape the site.
        </p>
      </Part>

      <Part title="The service">
        <p>
          Canvico is still being built. It is provided as it is: features may change or stop, and we cannot promise
          that it will always be available or free of mistakes. As far as the law allows, we are not liable for losses
          that come from using it.
        </p>
      </Part>

      <Part title="Changes and contact">
        <p>If these terms change, we will update this page and the date at the top.</p>
        <Contact lead="With questions about these terms, " />
      </Part>
    </LegalPage>
  );
}
