import { describe, expect, it } from "vitest";
import robots from "./robots";

const groups = () => robots().rules;
const group = (name) => groups().find((r) => [].concat(r.userAgent).includes(name));

describe("robots.txt", () => {
  it("allows search engines and keeps private pages out", () => {
    const all = group("*");
    expect(all.allow).toBe("/");
    expect(all.disallow).toEqual(expect.arrayContaining(["/api/", "/studio", "/orders", "/wishlist", "/artworks/*/checkout"]));
  });

  it("allows AI search bots, with the private pages still excluded", () => {
    for (const bot of ["OAI-SearchBot", "ChatGPT-User", "Claude-SearchBot", "Claude-User", "PerplexityBot", "Perplexity-User"]) {
      expect(group(bot).allow).toBe("/");
      expect(group(bot).disallow).toContain("/api/");
    }
  });

  it("blocks AI training crawlers", () => {
    for (const bot of ["GPTBot", "ClaudeBot", "Google-Extended", "CCBot", "Applebot-Extended", "Bytespider", "anthropic-ai", "cohere-ai", "Meta-ExternalAgent"]) {
      expect(group(bot).disallow).toBe("/");
    }
  });

  it("points at the sitemap", () => {
    expect(robots().sitemap).toMatch(/\/sitemap\.xml$/);
  });
});
