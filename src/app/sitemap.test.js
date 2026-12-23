import { afterEach, describe, expect, it, vi } from "vitest";
import sitemap from "./sitemap";
import { SITE_URL } from "@/lib/site";

afterEach(() => vi.unstubAllGlobals());

function backend(routes) {
  vi.stubGlobal("fetch", async (url) => {
    const hit = Object.entries(routes).find(([path]) => String(url).includes(path));
    return hit ? { ok: true, json: async () => hit[1] } : { ok: false, status: 500 };
  });
}

describe("sitemap", () => {
  it("lists the pages, the public artists and each public artwork once", async () => {
    backend({
      "/artworks/featured": { sale: [{ slug: "sky" }], auction: [], display: [{ slug: "sea" }] },
      "/artworks?limit": { items: [{ slug: "sky" }, { slug: "rock" }] },
      "/artists?limit": { items: [{ slug: "elena-frost" }] },
    });
    const urls = (await sitemap()).map((e) => e.url);
    expect(urls).toEqual(
      expect.arrayContaining(
        ["/", "/gallery", "/artists", "/privacy", "/terms", "/refunds", "/shipping", "/contact", "/copyright", "/faq", "/artists/elena-frost", "/artworks/sky", "/artworks/sea", "/artworks/rock"].map((p) => (p === "/" ? `${SITE_URL}/` : `${SITE_URL}${p}`)),
      ),
    );
    expect(urls.filter((u) => u.endsWith("/artworks/sky"))).toHaveLength(1);
  });

  it("still lists the fixed pages when the API is down", async () => {
    vi.stubGlobal("fetch", async () => {
      throw new Error("down");
    });
    const urls = (await sitemap()).map((e) => e.url);
    expect(urls).toContain(`${SITE_URL}/privacy`);
    expect(urls.some((u) => u.includes("/artworks/"))).toBe(false);
  });
});
