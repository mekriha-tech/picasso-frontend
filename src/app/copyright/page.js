import Link from "next/link";
import LegalPage, { Contact, Part } from "@/components/legal/LegalPage";

export const metadata = {
  alternates: { canonical: "/copyright" },
  title: "Copyright",
  description: "Who owns the artwork on Canvico, what you may and may not do with it, and how to report a copyright problem.",
};

// DRAFT policy: simple wording, to be checked by a lawyer before it is relied on.
export default function CopyrightPage() {
  return (
    <LegalPage title="Copyright">
      <p className="mt-8">
        The artworks on Canvico are made by the artists, and the artists keep the copyright in their work. This page
        says what that means for you. It works together with our{" "}
        <Link href="/terms" className="underline underline-offset-2">
          Terms
        </Link>
        .
      </p>

      <Part title="Viewing only">
        <p>
          Pictures of artworks are shown on Canvico for viewing. You may look at them and share a link to the page. You
          may not copy, download, scrape, resell or reuse the images or the text on the site without written
          permission from the owner. This includes using them to train or feed an AI system.
        </p>
        <p>
          The site asks search engines and AI crawlers not to collect its images. That is a request we make; it does
          not change who owns the work or what the rules are.
        </p>
      </Part>

      <Part title="Artists">
        <p>
          Artists who show work on Canvico confirm that it is their own and give Canvico permission to display and
          promote it. They keep their copyright. Buying an artwork gives you the physical piece, not the right to
          reproduce it.
        </p>
      </Part>

      <Part title="Report a copyright problem">
        <p>If you think work on Canvico copies your work or is used without permission, please tell us. Include:</p>
        <ul>
          <li>the address of the page on Canvico,</li>
          <li>what the original work is, and where we can see it,</li>
          <li>why you say it is yours or that you may act for its owner, and</li>
          <li>your name and how to reach you.</li>
        </ul>
        <Contact lead="To report it, " />
        <p>We act promptly: we look at the report, and may take the work down while we do.</p>
      </Part>
    </LegalPage>
  );
}
