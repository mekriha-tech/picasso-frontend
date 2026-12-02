import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ArtistTile } from "./Rails";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/",
}));

const artist = { slug: "elena-frost", display_name: "Elena Frost", primary_medium: "Oil", cover_image_url: null };

describe("ArtistTile photo", () => {
  it("shows the artist photo when avatar_url is present", () => {
    const { container } = render(<ArtistTile artist={{ ...artist, avatar_url: "https://cdn.example/e.webp" }} />);
    expect(container.querySelector('img[src="https://cdn.example/e.webp"]')).toBeInTheDocument();
  });

  it("falls back to initials when avatar_url is null or missing", () => {
    const { rerender } = render(<ArtistTile artist={{ ...artist, avatar_url: null }} />);
    expect(document.querySelector('[data-testid="avatar-placeholder"]')).toHaveTextContent("EF");
    rerender(<ArtistTile artist={artist} />);
    expect(document.querySelector('[data-testid="avatar-placeholder"]')).toHaveTextContent("EF");
    screen.getAllByRole("link", { name: "Elena Frost" }).forEach((a) => expect(a).toHaveAttribute("href", "/artists/elena-frost"));
  });
});
