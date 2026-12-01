import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import ArtistPage from "./page";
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
