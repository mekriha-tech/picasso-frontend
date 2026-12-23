import { describe, expect, it, vi } from "vitest";

vi.mock("@/components/SessionGuard", () => ({ default: ({ children }) => children }));

describe("default robots metadata", () => {
  it("keeps pages indexable but asks Google not to index images, and signals noai", async () => {
    const { metadata } = await import("./layout.js");
    expect(metadata.robots).toMatchObject({ index: true, follow: true, noimageindex: true });
    expect(metadata.other.robots).toBe("noai, noimageai");
    // og:image must stay possible for link previews: nothing here removes it
    expect(metadata.robots.noindex).toBeUndefined();
  });
});
