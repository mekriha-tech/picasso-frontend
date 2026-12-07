import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import ArtworkPage from "./page";
import { mockApi, resetSession } from "@/test/api-mock";

vi.mock("next/navigation", () => ({
  useParams: () => ({ slug: "blue" }),
  usePathname: () => "/artworks/blue",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

const photo = (n) => ({ url: `https://cdn.example/${n}.webp`, alt_text: `Photo ${n}`, sort_order: n });
const ARTWORK = { id: "w-1", slug: "blue", title: "Blue", listing_type: "display", badge: "display", artist: { slug: "e", display_name: "E" } };

afterEach(resetSession);

describe("artwork page viewer", () => {
  it("opens on the selected photo and keeps the page on the photo last viewed", async () => {
    mockApi({ "GET /api/v1/artworks/blue": { body: { ...ARTWORK, images: [photo(1), photo(2), photo(3)] } } });
    const user = userEvent.setup();
    render(<ArtworkPage />);
    await user.click(await screen.findByRole("button", { name: "Show image 2" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "View Blue full screen and zoom" }));
    expect(screen.getByText(/2 of 3/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Next photo" }));
    await user.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.getByRole("button", { name: "Show image 3" })).toHaveAttribute("aria-current", "true");
  });

  it("offers no viewer when there is no photo", async () => {
    mockApi({ "GET /api/v1/artworks/blue": { body: { ...ARTWORK, images: [], primary_image_url: null } } });
    render(<ArtworkPage />);
    await screen.findByRole("heading", { name: "Blue" });
    expect(screen.queryByRole("button", { name: /full screen/ })).not.toBeInTheDocument();
  });
});
