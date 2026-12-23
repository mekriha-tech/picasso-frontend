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

  it("allows the Claude search bots and Perplexity-User, with the private pages still excluded", () => {
    for (const bot of ["Claude-SearchBot", "Claude-User", "Perplexity-User"]) {
      expect(group(bot).allow).toBe("/");
      expect(group(bot).disallow).toContain("/api/");
    }
  });

  it("blocks AI training crawlers", () => {
    for (const bot of ["GPTBot", "ClaudeBot", "Google-Extended", "CCBot", "Applebot-Extended", "Bytespider", "anthropic-ai", "cohere-ai", "Meta-ExternalAgent"]) {
      expect(group(bot).disallow).toBe("/");
    }
  });

  it("blocks the AI and image scrapers the owner listed for image protection", () => {
    for (const bot of ["GPTBot", "ChatGPT-User", "OAI-SearchBot", "CCBot", "Google-Extended", "anthropic-ai", "ClaudeBot", "PerplexityBot", "Bytespider", "Amazonbot", "Applebot-Extended", "Meta-ExternalAgent", "ImagesiftBot", "Omgilibot", "cohere-ai", "Diffbot", "FacebookBot"]) {
      expect(group(bot).disallow).toBe("/");
    }
  });

  it("leaves Googlebot and Bingbot on the normal rules", () => {
    expect(group("Googlebot")).toBeUndefined();
    expect(group("Bingbot")).toBeUndefined();
    expect(group("*").allow).toBe("/");
  });

  it("points at the sitemap", () => {
    expect(robots().sitemap).toMatch(/\/sitemap\.xml$/);
  });
});
