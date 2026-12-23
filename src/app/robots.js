import { SITE_URL } from "@/lib/site";

// Which crawlers may read the site. Three groups:
//   1. everyone else (search engines): allowed, except private pages
//   2. AI SEARCH bots (they fetch pages to answer a user's question and link back): allowed
//   3. AI TRAINING crawlers (they collect work to train models): blocked, to protect the artists' work
// The owner chooses (1). To let a training crawler in, move its name from AI_TRAINING_BOTS to
// AI_SEARCH_BOTS (or delete it). A crawler follows only the group that names it, so every group
// repeats the private paths.

const AI_SEARCH_BOTS = ["Claude-SearchBot", "Claude-User", "Perplexity-User"];

const AI_TRAINING_BOTS = [
  "GPTBot",
  "ClaudeBot",
  "Google-Extended",
  "CCBot",
  "Applebot-Extended",
  "Bytespider",
  "anthropic-ai",
  "cohere-ai",
  "Meta-ExternalAgent",
  // Added for image protection (frontend#110): the owner chose to block these too, including the
  // search assistants OAI-SearchBot, ChatGPT-User and PerplexityBot.
  "OAI-SearchBot",
  "ChatGPT-User",
  "PerplexityBot",
  "Amazonbot",
  "ImagesiftBot",
  "Omgilibot",
  "Diffbot",
  "FacebookBot",
];

// Needs a login or is the visitor's own: nothing for a crawler to index.
export const PRIVATE_PATHS = [
  "/api/",
  "/login",
  "/signup",
  "/account",
  "/change-password",
  "/orders",
  "/quotes",
  "/wishlist",
  "/notifications",
  "/questions",
  "/studio",
  "/dashboard",
  "/home",
  "/become-an-artist",
  "/artworks/*/checkout",
  "/artworks/*/quote",
];

export default function robots() {
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow: PRIVATE_PATHS },
      { userAgent: AI_SEARCH_BOTS, allow: "/", disallow: PRIVATE_PATHS },
      { userAgent: AI_TRAINING_BOTS, disallow: "/" },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
