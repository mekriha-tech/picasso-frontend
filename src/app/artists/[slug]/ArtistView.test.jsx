import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import ArtistPage from "./ArtistView";
import { mockApi, resetSession } from "@/test/api-mock";

vi.mock("next/navigation", () => ({
  useParams: () => ({ slug: "elena-frost" }),
  usePathname: () => "/artists/elena-frost",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

const ARTIST = {
  slug: "elena-frost",
  display_name: "Elena Frost",
  primary_medium: "Oil",
  years_practising: 12,
  statement: "Cold light.",
  website_url: null,
  instagram: null,
  cover_image_url: null,
  works: [],
};

afterEach(resetSession);

describe("artist detail page photo", () => {
  it("shows avatar_url when present", async () => {
    mockApi({ "GET /api/v1/artists/elena-frost": { body: { ...ARTIST, avatar_url: "https://cdn.example/e.webp" } } });
    const { container } = render(<ArtistPage />);
    expect(await screen.findByRole("heading", { name: "Elena Frost" })).toBeInTheDocument();
    expect(container.querySelector('img[src="https://cdn.example/e.webp"]')).toBeInTheDocument();
  });

  it("shows a placeholder when avatar_url is null", async () => {
    mockApi({ "GET /api/v1/artists/elena-frost": { body: { ...ARTIST, avatar_url: null } } });
    render(<ArtistPage />);
    await screen.findByRole("heading", { name: "Elena Frost" });
    expect(document.querySelector('[data-testid="avatar-placeholder"]')).toHaveTextContent("EF");
  });
});

describe("artist detail page paintings", () => {
  const work = { id: "w-1", slug: "dawn", title: "Dawn", badge: "display", primary_image_url: "https://cdn.example/d.webp" };

  it("shows the artist's paintings in the side slider", async () => {
    mockApi({
      "GET /api/v1/artists/elena-frost": {
        body: { ...ARTIST, cover_image_url: "https://cdn.example/cover.webp", works: [work, { ...work, id: "w-2", primary_image_url: null }] },
      },
    });
    const { container } = render(<ArtistPage />);
    const slider = await screen.findByRole("region", { name: "Paintings by Elena Frost" });
    expect(slider.querySelector("img")).toHaveAttribute("src", work.primary_image_url);
    expect(screen.queryByRole("button", { name: "Next painting" })).not.toBeInTheDocument();
    expect(container.querySelector('img[src="https://cdn.example/cover.webp"]')).not.toBeInTheDocument();
  });

  it("falls back to the cover image when there is no painting to show", async () => {
    mockApi({
      "GET /api/v1/artists/elena-frost": { body: { ...ARTIST, cover_image_url: "https://cdn.example/cover.webp", works: [] } },
    });
    const { container } = render(<ArtistPage />);
    await screen.findByRole("heading", { name: "Elena Frost" });
    expect(screen.queryByRole("region", { name: /Paintings by/ })).not.toBeInTheDocument();
    expect(container.querySelector('img[src="https://cdn.example/cover.webp"]')).toBeInTheDocument();
  });
});
