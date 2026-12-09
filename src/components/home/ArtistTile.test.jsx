import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ArtistTile, Rail } from "./Rails";

const artist = { slug: "elena-frost", display_name: "Elena Frost", primary_medium: "Oil", cover_image_url: "https://cdn.example/cover.webp" };

describe("ArtistTile", () => {
  it("is one link to the artist page, with the name and medium inside it", () => {
    render(<ArtistTile artist={{ ...artist, avatar_url: "https://cdn.example/e.webp" }} />);
    const link = screen.getByRole("link", { name: "Elena Frost Oil" });
    expect(link).toHaveAttribute("href", "/artists/elena-frost");
    expect(screen.getAllByRole("link")).toHaveLength(1);
  });

  it("shows a large round photo (96 to 128px)", () => {
    const { container } = render(<ArtistTile artist={{ ...artist, avatar_url: "https://cdn.example/e.webp" }} />);
    const img = container.querySelector('img[src="https://cdn.example/e.webp"]');
    expect(img).toHaveClass("rounded-full");
    const size = Number(img.getAttribute("width"));
    expect(size).toBeGreaterThanOrEqual(96);
    expect(size).toBeLessThanOrEqual(128);
    expect(img).toHaveAttribute("alt", ""); // the name is printed right beside it
  });

  it("uses round initials, not an empty image box, when there is no photo", () => {
    const { rerender } = render(<ArtistTile artist={{ ...artist, avatar_url: null }} />);
    const placeholder = screen.getByTestId("avatar-placeholder");
    expect(placeholder).toHaveTextContent("EF");
    expect(placeholder).toHaveClass("rounded-full");
    rerender(<ArtistTile artist={artist} />);
    expect(screen.getByTestId("avatar-placeholder")).toHaveTextContent("EF");
    expect(screen.queryByText("Image coming soon")).not.toBeInTheDocument();
    expect(document.querySelector("img")).toBeNull(); // the cover image is not used on the tile
  });

  it("has no dead Follow button", () => {
    render(<ArtistTile artist={artist} />);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(screen.queryByText(/follow|coming soon/i)).not.toBeInTheDocument();
  });

  it("leaves out the medium line when there is none", () => {
    render(<ArtistTile artist={{ ...artist, primary_medium: null }} />);
    expect(screen.getByRole("link", { name: "Elena Frost" })).toBeInTheDocument();
  });

  it("has a visible keyboard focus ring and a 44px touch target", () => {
    render(<ArtistTile artist={artist} />);
    const link = screen.getByRole("link");
    expect(link.className).toMatch(/focus-visible:ring/);
    expect(link).toHaveClass("min-h-11");
  });

  it("fits a horizontal rail: fixed width, does not shrink, snaps", () => {
    render(
      <Rail label="Artists">
        <ArtistTile artist={artist} />
      </Rail>,
    );
    const tile = screen.getByRole("link").parentElement;
    expect(tile).toHaveClass("shrink-0", "snap-start");
    expect(screen.getByRole("region", { name: "Artists" })).toHaveClass("overflow-x-auto");
  });
});
