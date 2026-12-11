import { describe, expect, it } from "vitest";
import { artistJsonLd, artistMetadata, artworkJsonLd, artworkMetadata, homeJsonLd, trimText } from "./seo";
import { SITE_URL } from "./site";

const ARTIST = { slug: "elena-frost", display_name: "Elena Frost" };
const WORK = {
  id: "1",
  slug: "sky",
  title: "Sky",
  artist: ARTIST,
  medium: "Oil on canvas",
  year: 2024,
  category: "Landscape",
  width_cm: "60.00",
  height_cm: "80.00",
  description: "A wide sky\nover a quiet field.",
  listing_type: "sale",
  status: "published",
  price: "16000.00",
  primary_image_url: "https://cdn.example/sky.jpg",
  images: [{ url: "https://cdn.example/sky.jpg", alt_text: "Blue sky over a field", sort_order: 0, is_primary: true }],
};

describe("trimText", () => {
  it("collapses whitespace and cuts long text at a word", () => {
    expect(trimText("a  b\n c")).toBe("a b c");
    const out = trimText("word ".repeat(80), 50);
    expect(out.length).toBeLessThanOrEqual(50);
    expect(out.endsWith("…")).toBe(true);
    expect(out).not.toMatch(/wor…$/);
  });
});

describe("artworkMetadata", () => {
  it("builds the title, description, canonical and share image", () => {
    const m = artworkMetadata(WORK);
    expect(m.title).toEqual({ absolute: "Sky by Elena Frost | Canvico" });
    expect(m.description).toBe("A wide sky over a quiet field.");
    expect(m.alternates.canonical).toBe("/artworks/sky");
    expect(m.openGraph.images).toEqual([{ url: "https://cdn.example/sky.jpg", alt: "Blue sky over a field" }]);
    expect(m.twitter.card).toBe("summary_large_image");
  });

  it("falls back to a factual description when there is no story", () => {
    const m = artworkMetadata({ ...WORK, description: null });
    expect(m.description).toContain("Sky by Elena Frost");
    expect(m.description).toContain("Oil on canvas");
  });

  it("omits share images when the work has none", () => {
    const m = artworkMetadata({ ...WORK, primary_image_url: null, images: [] });
    expect(m.openGraph.images).toBeUndefined();
    expect(m.twitter.card).toBe("summary");
  });
});

describe("artistMetadata", () => {
  it("uses the statement and the avatar", () => {
    const m = artistMetadata({ ...ARTIST, primary_medium: "Oil", statement: "I paint skies.", avatar_url: "https://cdn.example/e.jpg" });
    expect(m.title).toEqual({ absolute: "Elena Frost, Oil | Canvico" });
    expect(m.description).toBe("I paint skies.");
    expect(m.alternates.canonical).toBe("/artists/elena-frost");
    expect(m.openGraph.images[0].url).toBe("https://cdn.example/e.jpg");
  });
});

describe("artworkJsonLd", () => {
  const graph = (a) => artworkJsonLd(a)["@graph"];

  it("describes a work for sale as a VisualArtwork with an Offer in INR", () => {
    const [art, crumbs] = graph(WORK);
    expect(art["@type"]).toBe("VisualArtwork");
    expect(art.creator).toMatchObject({ "@type": "Person", name: "Elena Frost", url: `${SITE_URL}/artists/elena-frost` });
    expect(art.artMedium).toBe("Oil on canvas");
    expect(art.width).toEqual({ "@type": "QuantitativeValue", value: 60, unitCode: "CMT" });
    expect(art.offers).toEqual({
      "@type": "Offer",
      url: `${SITE_URL}/artworks/sky`,
      priceCurrency: "INR",
      price: "16000.00",
      availability: "https://schema.org/InStock",
    });
    expect(crumbs["@type"]).toBe("BreadcrumbList");
    expect(crumbs.itemListElement.map((i) => i.name)).toEqual(["Home", "Elena Frost", "Sky"]);
  });

  it("marks sold and reserved works as unavailable", () => {
    expect(graph({ ...WORK, price: null, sold: true, sold_price: "15000.00" })[0].offers).toMatchObject({
      availability: "https://schema.org/SoldOut",
      price: "15000.00",
    });
    expect(graph({ ...WORK, status: "reserved" })[0].offers.availability).toBe("https://schema.org/OutOfStock");
    // Sold with no recorded price: no price rather than an invented one.
    expect(graph({ ...WORK, price: null, status: "sold", sold_price: null })[0].offers).not.toHaveProperty("price");
  });

  it("gives works that are only on display no Offer", () => {
    expect(graph({ ...WORK, listing_type: "display", price: null })[0]).not.toHaveProperty("offers");
  });
});

describe("artistJsonLd", () => {
  it("lists the person, their works and only real profile links", () => {
    const g = artistJsonLd({
      ...ARTIST,
      statement: "I paint skies.",
      website_url: "https://elena.example",
      instagram: "@elena",
      works: [WORK],
    })["@graph"];
    expect(g[0]).toMatchObject({ "@type": "Person", name: "Elena Frost", sameAs: ["https://elena.example/"] });
    expect(g[1].itemListElement[0]).toMatchObject({ position: 1, name: "Sky", url: `${SITE_URL}/artworks/sky` });
    expect(g[2]["@type"]).toBe("BreadcrumbList");
  });
});

describe("homeJsonLd", () => {
  it("is an Organization and a WebSite with nothing invented", () => {
    const g = homeJsonLd()["@graph"];
    expect(g.map((n) => n["@type"])).toEqual(["Organization", "WebSite"]);
    expect(g[0]).not.toHaveProperty("sameAs");
    expect(g[0]).not.toHaveProperty("address");
  });
});
