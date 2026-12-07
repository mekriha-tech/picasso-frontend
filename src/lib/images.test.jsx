import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import MyArtworksPage from "@/app/studio/artworks/page";
import ArtworkCard from "@/components/ArtworkCard";
import { RailCard } from "@/components/home/Rails";
import { loggedIn, mockApi, resetSession } from "@/test/api-mock";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }), usePathname: () => "/" }));

const FULL = "https://cdn.example/full.webp";
const SMALL = "https://cdn.example/preview.webp";
const work = (preview) => ({
  id: "w-1", slug: "dawn", title: "Dawn", status: "draft", listing_type: "display", badge: "display",
  primary_image_url: FULL, primary_preview_url: preview, artist: { slug: "e", display_name: "E" },
});

const CASES = [
  ["the preview when there is one", SMALL, SMALL],
  ["the full image when the preview is null", null, FULL],
  ["the full image when the field is absent", undefined, FULL],
];

afterEach(resetSession);

describe.each(CASES)("cards use %s", (_, preview, expected) => {
  it.each([
    ["catalogue card", ArtworkCard],
    ["home rail card", RailCard],
  ])("on the %s", (__, Card) => {
    render(<Card artwork={work(preview)} />);
    const img = screen.getByAltText("Dawn");
    expect(img).toHaveAttribute("src", expected);
    expect(img).toHaveAttribute("loading", "lazy");
  });

  it("in the studio grid", async () => {
    loggedIn();
    mockApi({ "GET /api/v1/studio/artworks": { body: { items: [work(preview)], next_cursor: null } } });
    const { container } = render(<MyArtworksPage />);
    await screen.findByRole("link", { name: /Dawn/ });
    expect(container.querySelector("li img")).toHaveAttribute("src", expected);
  });
});
