import { render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import HomePage from "./page";
import { ARTIST_ME, loggedIn, mockApi, resetSession } from "@/test/api-mock";

const nav = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => nav, usePathname: () => "/home" }));

beforeEach(loggedIn);
afterEach(resetSession);

describe("home page", () => {
  it("is headed by the Canvico logo and keeps only the VR gallery panel dark", async () => {
    mockApi({
      "GET /api/v1/auth/me": { body: ARTIST_ME },
      "GET /api/v1/artworks/featured": { body: { sale: [], auction: [], display: [] } },
      "GET /api/v1/artworks": {
        body: {
          items: [{ id: "w-1", slug: "dawn", title: "Dawn", listing_type: "display", primary_image_url: "https://cdn.example/dawn.webp" }],
          next_cursor: null,
        },
      },
      "GET /api/v1/artists": { body: { items: [], next_cursor: null } },
    });
    const { container } = render(<HomePage />);

    const heading = await screen.findByRole("heading", { level: 1, name: "Canvico" });
    expect(within(heading).getByRole("img")).toHaveAttribute("src", expect.stringContaining("canvico-logo"));

    const dark = container.querySelectorAll("[class~='bg-neutral-950'], [class~='bg-black']");
    expect(dark).toHaveLength(1);
    expect(within(dark[0]).getByRole("button", { name: "Enter the gallery" })).toBeInTheDocument();
    expect(within(dark[0]).queryByRole("heading", { level: 1 })).not.toBeInTheDocument();

    const wall = within(dark[0]).getByRole("region", { name: "Preview of the virtual gallery" });
    expect(within(wall).getByRole("img", { name: "Dawn" })).toBeInTheDocument();

    expect(container).not.toHaveTextContent(/picasso/i);
    expect(container).not.toHaveTextContent(/finds its audience/i);
  });
});
