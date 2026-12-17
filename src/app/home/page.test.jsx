import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import HomePage from "./page";
import { ARTIST_ME, BUYER_ME, loggedIn, mockApi, resetSession } from "@/test/api-mock";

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
    expect(within(dark[0]).getByRole("link", { name: "Enter the gallery" })).toBeInTheDocument();
    expect(within(dark[0]).queryByRole("heading", { level: 1 })).not.toBeInTheDocument();

    const wall = within(dark[0]).getByRole("region", { name: "Preview of the virtual gallery" });
    expect(within(wall).getByRole("img", { name: "Dawn" })).toBeInTheDocument();

    expect(container).not.toHaveTextContent(/picasso/i);
    expect(container).not.toHaveTextContent(/finds its audience/i);
  });
});

describe("the second action on the VR gallery card", () => {
  const routes = (me) => ({
    "GET /api/v1/auth/me": { body: me },
    "GET /api/v1/artworks/featured": { body: { sale: [], auction: [], display: [] } },
    "GET /api/v1/artworks": { body: { items: [], next_cursor: null } },
    "GET /api/v1/artists": { body: { items: [], next_cursor: null } },
  });

  it("offers an artist Submit Artwork, which opens the upload form", async () => {
    mockApi(routes(ARTIST_ME));
    render(<HomePage />);
    expect(await screen.findByRole("link", { name: "Submit Artwork" })).toHaveAttribute("href", "/studio/artworks/new");
  });

  it("offers anyone else only the gallery, and keeps the artist request link in the footer", async () => {
    mockApi(routes(BUYER_ME));
    const { container } = render(<HomePage />);
    await screen.findByRole("link", { name: "Enter the gallery" });
    expect(screen.queryByRole("link", { name: /Submit Artwork|Become an artist/ })).not.toBeInTheDocument();
    const footer = within(container.querySelector("footer"));
    expect(await footer.findByRole("link", { name: "Request for Artist profile" })).toHaveAttribute("href", "/become-an-artist");
  });
});

describe("art exhibitions", () => {
  const routes = (exhibitions) => ({
    "GET /api/v1/auth/me": { body: BUYER_ME },
    "GET /api/v1/artworks/featured": { body: { sale: [], auction: [], display: [] } },
    "GET /api/v1/artworks": { body: { items: [], next_cursor: null } },
    "GET /api/v1/artists": { body: { items: [], next_cursor: null } },
    "GET /api/v1/exhibitions": exhibitions,
  });

  it("lists the published galleries, each opening on the gallery page", async () => {
    mockApi(routes({ body: { items: [{ slug: "monsoon", title: "Monsoon Light", description: null, cover_image_url: null, locked: false }] } }));
    const { container } = render(<HomePage />);
    expect(await screen.findByRole("link", { name: "Monsoon Light" })).toHaveAttribute("href", "/gallery?g=monsoon");
    expect(container).not.toHaveTextContent(/exhibitions are coming soon/i);
  });

  it("makes the banner button a list of galleries when there are several", async () => {
    mockApi(routes({ body: { items: [{ slug: "a", title: "First", locked: false }, { slug: "b", title: "Second", locked: false }] } }));
    const user = userEvent.setup();
    render(<HomePage />);
    const button = await screen.findByRole("button", { name: /Enter the gallery/ });
    await user.click(button);
    const list = document.getElementById(button.getAttribute("aria-controls"));
    expect(within(list).getByRole("link", { name: "Second" })).toHaveAttribute("href", "/gallery?g=b");
  });

  it.each([
    ["there are none", { body: { items: [] } }],
    ["they cannot be read", { status: 500, body: { detail: "boom" } }],
  ])("still links to the gallery when %s", async (_, answer) => {
    mockApi(routes(answer));
    render(<HomePage />);
    expect(await screen.findByRole("link", { name: "Visit the VR gallery →" })).toHaveAttribute("href", "/gallery");
  });
});

describe("wishlist tab", () => {
  const card = (id, over = {}) => ({ id, slug: id, title: `Work ${id}`, listing_type: "display", artist: { slug: "e", display_name: "E" }, ...over });
  const base = (wishlist) => ({
    "GET /api/v1/auth/me": { body: ARTIST_ME },
    "GET /api/v1/artworks/featured": { body: { sale: [], auction: [], display: [] } },
    "GET /api/v1/artworks": { body: { items: [card("a", { in_wishlist: true }), card("b")], next_cursor: null } },
    "GET /api/v1/artists": { body: { items: [], next_cursor: null } },
    "GET /api/v1/me/wishlist": wishlist,
  });

  it("shows hearts from the catalogue, and has no dead tab or coming-soon text", async () => {
    mockApi(base({ body: { items: [], next_cursor: null } }));
    const { container } = render(<HomePage />);
    const newest = await screen.findByRole("region", { name: "Artworks" });
    expect(within(newest).getAllByRole("button", { name: "Remove from wishlist" })).toHaveLength(1);
    expect(within(newest).getAllByRole("button", { name: "Add to wishlist" })).toHaveLength(1);
    expect(screen.queryByRole("button", { name: /Recently Viewed|Wishlists Preview/ })).not.toBeInTheDocument();
    expect(container).not.toHaveTextContent(/wishlist is coming soon/i);
  });

  it("lists the wishlist, and an un-hearted work leaves it", async () => {
    mockApi({ ...base({ body: { items: [card("a", { in_wishlist: true }), card("c", { in_wishlist: true })], next_cursor: null } }), "DELETE /api/v1/me/wishlist/c": { status: 204 } });
    const user = userEvent.setup();
    render(<HomePage />);
    await screen.findByRole("region", { name: "Artworks" });
    await user.click(screen.getByRole("button", { name: "Wishlist" }));
    const rail = await screen.findByRole("region", { name: "Wishlist" });
    expect(within(rail).getByText("Work c")).toBeInTheDocument();
    await user.click(within(rail).getAllByRole("button", { name: "Remove from wishlist" })[1]);
    await waitFor(() => expect(within(rail).queryByText("Work c")).not.toBeInTheDocument());
    expect(within(rail).getByText("Work a")).toBeInTheDocument();
  });

  it("has an empty state", async () => {
    mockApi(base({ body: { items: [], next_cursor: null } }));
    const user = userEvent.setup();
    render(<HomePage />);
    await screen.findByRole("region", { name: "Artworks" });
    await user.click(screen.getByRole("button", { name: "Wishlist" }));
    expect(await screen.findByText(/Your wishlist is empty/)).toBeInTheDocument();
  });

  it("says so when the wishlist cannot be loaded", async () => {
    mockApi(base({ status: 500, body: { detail: "Something broke" } }));
    const user = userEvent.setup();
    render(<HomePage />);
    await screen.findByRole("region", { name: "Artworks" });
    await user.click(screen.getByRole("button", { name: "Wishlist" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Something broke");
  });
});

describe("heart failure on a card", () => {
  it("rolls back and shows the quiet message under the card, not over the rail", async () => {
    mockApi({
      "GET /api/v1/auth/me": { body: ARTIST_ME },
      "GET /api/v1/artworks/featured": { body: { sale: [], auction: [], display: [] } },
      "GET /api/v1/artworks": { body: { items: [{ id: "a", slug: "a", title: "Work a", listing_type: "display", artist: { slug: "e", display_name: "E" } }], next_cursor: null } },
      "GET /api/v1/artists": { body: { items: [], next_cursor: null } },
      "POST /api/v1/me/wishlist/a": { status: 500, body: { detail: "boom" } },
    });
    const user = userEvent.setup();
    render(<HomePage />);
    const rail = await screen.findByRole("region", { name: "Artworks" });
    await user.click(within(rail).getByRole("button", { name: "Add to wishlist" }));
    expect(await within(rail).findByText("Couldn’t update your wishlist. Please try again.")).toBeInTheDocument();
    expect(within(rail).getByRole("button", { name: "Add to wishlist" })).toHaveAttribute("aria-pressed", "false");
  });
});

describe("home tiers", () => {
  const A = (slug, tier) => ({ slug, display_name: slug.toUpperCase(), tier });
  const work = { id: "w-1", slug: "dawn", title: "Dawn", listing_type: "sale", price: "30000.00", artist: { slug: "mia", display_name: "MIA", tier: "master" } };
  const routes = (artworks) => ({
    "GET /api/v1/auth/me": { body: BUYER_ME },
    "GET /api/v1/artworks/featured": { body: { sale: [], auction: [], display: [] } },
    "GET /api/v1/artworks": artworks,
    "GET /api/v1/exhibitions": { body: { items: [] } },
    "GET /api/v1/artists": (req) => ({ body: { items: [req.url.includes("tier=master") ? A("mia", "master") : A("eli", "emerging")], next_cursor: null } }),
  });

  it("puts Master Artists first, then Emerging Artists, each its own row", async () => {
    mockApi(routes({ body: { items: [work], next_cursor: null } }));
    render(<HomePage />);
    const masters = await screen.findByRole("region", { name: "Master Artists" });
    const emerging = await screen.findByRole("region", { name: "Emerging Artists" });
    expect(masters.compareDocumentPosition(emerging) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(within(masters).getByText("MIA")).toBeInTheDocument();
    expect(within(emerging).getByText("ELI")).toBeInTheDocument();
    expect(screen.getByText(/Start your collection/)).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "See all →" }).map((l) => l.getAttribute("href"))).toEqual(["/artists?tier=master", "/artists?tier=emerging"]);
  });

  it("badges a Master's artwork and filters Emerging by price", async () => {
    const api = mockApi(routes({ body: { items: [work], next_cursor: null } }));
    const user = userEvent.setup();
    render(<HomePage />);
    const rail = await screen.findByRole("region", { name: "Artworks" });
    expect(within(rail).getByText("Master Artist")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Under ₹25,000" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Emerging Artists" }));
    await user.click(await screen.findByRole("button", { name: "Under ₹25,000" }));
    await waitFor(() => expect(api.calls("GET /api/v1/artworks").at(-1).url).toMatch(/tier=emerging.*max_price=25000|max_price=25000.*tier=emerging/));
  });

  it("leaves no empty Emerging row when only Masters are public", async () => {
    const r = routes({ body: { items: [work], next_cursor: null } });
    r["GET /api/v1/artists"] = (req) => ({ body: { items: req.url.includes("tier=master") ? [A("mia", "master")] : [], next_cursor: null } });
    mockApi(r);
    render(<HomePage />);
    expect(await screen.findByRole("region", { name: "Master Artists" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Emerging Artists" })).not.toBeInTheDocument();
    expect(screen.queryByText(/Start your collection/)).not.toBeInTheDocument();
  });
});
