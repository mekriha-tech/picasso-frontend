// The artist-facing "is my artwork safe" wording, in one place so it is easy to change. DRAFT:
// for the owner's lawyer to check. No promise of "100% safe" or guaranteed tracing. The contact
// address is never here: the FAQ page adds it from NEXT_PUBLIC_CONTACT_EMAIL where `contact` is set.

export const PROTECTION_FAQ_TITLE = "Is my artwork safe on Canvico?";

export const PROTECTION_FAQ = [
  {
    q: "Do I upload with or without a watermark?",
    a: "Without. Please upload your original photo or scan with no watermark of your own. When you upload, we add Canvico's protection: a faint watermark with your name and Canvico across the image shown on the site.",
  },
  {
    q: "Can people download my full-resolution file?",
    a: "No. The public copy is reduced in size and watermarked, and the full-resolution original is never shown. Right-click saving is turned off, and the site asks search engines and AI crawlers not to list or use your images.",
  },
  {
    q: "What is the invisible mark?",
    a: "Every new upload carries a hidden ID in the pixels. It survives most re-saving and resizing, so we can check whether a copy found elsewhere came from Canvico. Images uploaded earlier are still being updated, so not all of them carry it yet.",
  },
  {
    q: "Can you stop screenshots?",
    a: "No, and no website can. We make copying inconvenient and keep the evidence so we can act if it happens.",
  },
  {
    q: "Who owns my artwork?",
    a: "You do. You only give Canvico permission to display and promote it. See our copyright page and Terms for the details.",
    links: [
      { href: "/copyright", label: "Copyright" },
      { href: "/terms", label: "Terms" },
    ],
  },
  {
    q: "What do I do if I find a copy?",
    a: "Tell us the address of the page and where you found the copy, and we will help you with a takedown request. We cannot promise the result, because that depends on the other site.",
    contact: "To report a copy, ",
  },
];

// The short card shown to artists before they apply and on a new studio.
export const PROTECTION_CARD = {
  title: "Your work is protected",
  text: "We watermark and reduce the public image, add a hidden ID to every new upload and switch off right-click saving. See how it works.",
  link: "Read the FAQ",
};
