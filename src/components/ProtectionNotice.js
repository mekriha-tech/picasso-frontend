import Link from "next/link";

// "How we protect your work", shown where artists upload photos. All the wording is here so it is
// easy to change. The invisible mark is worded "We are adding" on purpose: it is not live yet
// (backend issue #111). Change that line when it is.
export const PROTECTION_NOTICE = {
  title: "How we protect your work",
  intro: "Please upload your original photo or scan without any watermark. We add our own protection when you upload:",
  points: [
    "A faint watermark with your name and Canvico is placed across the image shown on the site.",
    "The public image is kept at a reduced size, never the full-resolution original.",
    "A copyright notice with your name is added to the file.",
    "We are adding an invisible mark that carries a unique ID, so we can check whether a copy found elsewhere came from Canvico and help you with a takedown.",
    "Right-click saving is disabled, and the site asks search engines and AI crawlers not to use your images.",
  ],
  outro:
    "No website can stop someone taking a screenshot, so we make copying inconvenient and keep the evidence to act if it happens. Your artwork stays yours. You only give Canvico permission to display and promote it.",
};

export default function ProtectionNotice({ className = "" }) {
  const { title, intro, points, outro } = PROTECTION_NOTICE;
  return (
    <section aria-labelledby="protection-title" className={`space-y-2 rounded-lg border border-border p-4 text-sm ${className}`}>
      <h2 id="protection-title" className="text-base font-medium">
        {title}
      </h2>
      <p>{intro}</p>
      <ul className="list-disc space-y-1 pl-5">
        {points.map((p) => (
          <li key={p}>{p}</li>
        ))}
      </ul>
      <p>{outro}</p>
      <p>
        <Link href="/copyright" className="underline underline-offset-2">
          More on copyright
        </Link>
      </p>
    </section>
  );
}
