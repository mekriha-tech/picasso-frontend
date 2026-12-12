import { describe, expect, it } from "vitest";

const PRIVATE = ["login", "signup", "account", "change-password", "orders", "wishlist", "notifications", "questions", "become-an-artist", "dashboard", "home", "gallery", "studio"];

describe("private pages are kept out of search results", () => {
  it.each(PRIVATE)("/%s", async (route) => {
    const { metadata } = await import(`./${route}/layout.js`);
    expect(metadata.robots).toEqual({ index: false, follow: false });
  });

  it("the checkout", async () => {
    const { metadata } = await import("./artworks/[slug]/checkout/layout.js");
    expect(metadata.robots).toEqual({ index: false, follow: false });
  });
});
