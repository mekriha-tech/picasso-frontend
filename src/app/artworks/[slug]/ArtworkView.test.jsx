import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import ArtworkPage from "./ArtworkView";
import PriceProvider from "@/components/Price";
import { ARTIST_ME, loggedIn, mockApi, resetSession } from "@/test/api-mock";

const nav = vi.hoisted(() => ({ router: { push: vi.fn(), replace: vi.fn() } }));
vi.mock("next/navigation", () => ({
  useParams: () => ({ slug: "blue" }),
  usePathname: () => "/artworks/blue",
  useRouter: () => nav.router,
}));

const photo = (n) => ({ url: `https://cdn.example/${n}.webp`, alt_text: `Photo ${n}`, sort_order: n });
const ARTWORK = { id: "w-1", slug: "blue", title: "Blue", listing_type: "display", badge: "display", artist: { slug: "e", display_name: "E" } };

afterEach(() => {
  resetSession();
  nav.router.push.mockClear();
});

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

  it("credits the artist under the picture and protects the picture from casual saving", async () => {
    mockApi({ "GET /api/v1/artworks/blue": { body: { ...ARTWORK, images: [photo(1)] } } });
    render(<ArtworkPage />);
    expect(await screen.findByText("© E")).toBeInTheDocument();
    const img = screen.getByAltText("Photo 1");
    expect(img).toHaveAttribute("draggable", "false");
    expect(img.className).toContain("select-none");
  });

  it("offers no viewer when there is no photo", async () => {
    mockApi({ "GET /api/v1/artworks/blue": { body: { ...ARTWORK, images: [], primary_image_url: null } } });
    render(<ArtworkPage />);
    await screen.findByRole("heading", { name: "Blue" });
    expect(screen.queryByRole("button", { name: /full screen/ })).not.toBeInTheDocument();
  });
});

describe("Buy now", () => {
  const SALE = { ...ARTWORK, listing_type: "sale", badge: "For Sale", status: "published", price: "16000.00" };

  it("sends a logged-out visitor to log in, then back to the checkout", async () => {
    mockApi({ "GET /api/v1/artworks/blue": { body: SALE } });
    const user = userEvent.setup();
    render(<ArtworkPage />);
    await user.click(await screen.findByRole("button", { name: "Buy now" }));
    expect(nav.router.push).toHaveBeenCalledWith("/login?next=%2Fartworks%2Fblue%2Fcheckout");
  });

  it("takes a logged-in visitor to the checkout", async () => {
    loggedIn();
    mockApi({ "GET /api/v1/artworks/blue": { body: SALE } });
    const user = userEvent.setup();
    render(<ArtworkPage />);
    await user.click(await screen.findByRole("button", { name: "Buy now" }));
    expect(nav.router.push).toHaveBeenCalledWith("/artworks/blue/checkout");
  });

  it("shows the buyer with an open payment window Complete your payment, not Reserved", async () => {
    loggedIn();
    mockApi({ "GET /api/v1/artworks/blue": { body: { ...SALE, status: "reserved", reserved_by_me: true, pending_order_id: "o-1" } } });
    const user = userEvent.setup();
    render(<ArtworkPage />);
    await user.click(await screen.findByRole("button", { name: "Complete your payment" }));
    expect(nav.router.push).toHaveBeenCalledWith("/artworks/blue/checkout");
    expect(screen.queryByText(/please try again later/)).not.toBeInTheDocument();
  });

  it("shows a reserved work as Reserved with a try-later message and no Buy now", async () => {
    mockApi({ "GET /api/v1/artworks/blue": { body: { ...SALE, status: "reserved" } } });
    render(<ArtworkPage />);
    expect(await screen.findByText(/please try again later/)).toBeInTheDocument();
    expect(screen.getByText("Reserved")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Buy now" })).not.toBeInTheDocument();
  });
});

describe("wishlist on the artwork page", () => {
  it("toggles for real: hearted work says Remove from wishlist, and there is no coming-soon text", async () => {
    loggedIn();
    const api = mockApi({
      "GET /api/v1/artworks/blue": { body: { ...ARTWORK, in_wishlist: true } },
      "DELETE /api/v1/me/wishlist/w-1": { status: 204 },
    });
    const user = userEvent.setup();
    const { container } = render(<ArtworkPage />);
    await user.click(await screen.findByRole("button", { name: "Remove from wishlist" }));
    expect(await screen.findByRole("button", { name: "Add to wishlist" })).toBeInTheDocument();
    expect(api.calls("DELETE /api/v1/me/wishlist/w-1")).toHaveLength(1);
    expect(container).not.toHaveTextContent(/wishlist is coming soon/i);
  });
});

describe("server-rendered markup", () => {
  it("contains the real content before any script runs", async () => {
    const { renderToString } = await import("react-dom/server");
    const html = renderToString(
      <ArtworkPage
        initial={{
          ...ARTWORK,
          title: "Sky",
          artist: { slug: "elena", display_name: "Elena Frost" },
          medium: "Oil",
          year: 2024,
          description: "A wide sky.",
          listing_type: "sale",
          status: "published",
          price: "16000.00",
          images: [photo(1)],
        }}
      />,
    );
    expect(html).toContain("<h1");
    expect(html).toContain("Sky");
    expect(html).toContain("Elena Frost");
    expect(html).toContain("A wide sky.");
    expect(html).toContain("₹ 16,000");
    expect(html).toContain('alt="Photo 1"');
    expect(html).not.toContain("Loading");
  });
});

describe("an artist's own artwork", () => {
  const SALE = { ...ARTWORK, listing_type: "sale", status: "published", price: "16000.00", images: [], primary_image_url: null };
  const asArtist = (slug) => {
    loggedIn();
    mockApi({
      "GET /api/v1/artworks/blue": { body: SALE },
      "GET /api/v1/auth/me": { body: ARTIST_ME },
      "GET /api/v1/me/artist-profile": { body: { slug } },
      "GET /api/v1/me/notifications": { body: { items: [], unread_count: 0 } },
    });
    render(<ArtworkPage />);
  };

  it("says Own Artwork instead of offering to buy", async () => {
    asArtist("e");
    expect(await screen.findByText("Own Artwork")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Buy now" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Own Artwork" })).not.toBeInTheDocument();
  });

  it("still lets an artist buy someone else's work", async () => {
    asArtist("someone-else");
    await vi.waitFor(() => expect(screen.getByRole("button", { name: "Buy now" })).toBeEnabled());
    expect(screen.queryByText("Own Artwork")).not.toBeInTheDocument();
  });
});

describe("a visitor outside India", () => {
  const SALE = { ...ARTWORK, listing_type: "sale", badge: "For Sale", status: "published", price: "50000.00" };
  const RATES = { USD: 0.0118, GBP: 0.009 };
  const real = Intl.DateTimeFormat.prototype.resolvedOptions;

  function visit(timeZone, { work = SALE, rates = RATES } = {}) {
    vi.spyOn(Intl.DateTimeFormat.prototype, "resolvedOptions").mockImplementation(function () {
      return { ...real.call(this), timeZone };
    });
    mockApi({ "GET /api/v1/artworks/blue": { body: work } });
    return render(
      <PriceProvider rates={rates}>
        <ArtworkPage />
      </PriceProvider>,
    );
  }
  afterEach(() => {
    window.localStorage.removeItem("canvico_currency");
    window.localStorage.removeItem("canvico_ip_country");
  });

  it("sees an estimate, is asked to enquire first, and can still buy for an Indian address", async () => {
    const user = userEvent.setup();
    visit("Europe/London");
    expect(await screen.findByRole("link", { name: "Request a shipping quote" })).toHaveAttribute(
      "href",
      "/artworks/blue/quote",
    );
    expect(screen.getByText("about £450")).toBeInTheDocument();
    expect(screen.getByText("₹ 50,000", { exact: false })).toBeInTheDocument();
    expect(screen.getByText(/in rupees \(₹\) is what you are charged/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Rates By Exchange Rate API" })).toHaveAttribute("href", "https://www.exchangerate-api.com");
    expect(screen.queryByText("Shipping within India included.")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Shipping to an address in India? Buy now" }));
    expect(nav.router.push).toHaveBeenCalledWith("/login?next=%2Fartworks%2Fblue%2Fcheckout");
  });

  it("can change the currency, which is remembered", async () => {
    const user = userEvent.setup();
    const first = visit("Europe/London");
    await user.selectOptions(await screen.findByLabelText("Show estimates in"), "USD");
    expect(screen.getByText("about US$590")).toBeInTheDocument();
    first.unmount();
    visit("Europe/London");
    expect(await screen.findByText("about US$590")).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText("Show estimates in"), "INR");
    expect(screen.queryByText(/^about /)).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Rates By Exchange Rate API" })).not.toBeInTheDocument();
  });

  it("sees rupees only, and still the enquiry, when there are no rates", async () => {
    visit("Europe/London", { rates: null });
    expect(await screen.findByRole("link", { name: "Request a shipping quote" })).toBeInTheDocument();
    expect(screen.queryByText(/^about /)).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Show estimates in")).not.toBeInTheDocument();
  });

  it("changes nothing for a sold work", async () => {
    visit("Europe/London", { work: { ...SALE, status: "sold", sold: true } });
    expect(await screen.findByText("This artwork has been sold.")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Request a shipping quote" })).not.toBeInTheDocument();
  });

  it("is not what a visitor in India sees", async () => {
    visit("Asia/Kolkata");
    expect(await screen.findByRole("button", { name: "Buy now" })).toBeInTheDocument();
    expect(screen.getByText("Shipping within India included.")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Request a shipping quote" })).not.toBeInTheDocument();
    expect(screen.queryByText(/^about /)).not.toBeInTheDocument();
    // The currency control is there for everyone, on rupees by default.
    expect(screen.getByLabelText("Show estimates in")).toHaveValue("INR");
  });
});

describe("certificate of authenticity", () => {
  it.each([
    ["a work for sale", { listing_type: "sale", status: "published", price: "16000.00" }, true],
    ["a reserved work", { listing_type: "sale", status: "reserved", price: "16000.00" }, true],
    ["a sold work", { listing_type: "sale", status: "sold", sold: true, price: "16000.00" }, false],
    ["a showcase work", { listing_type: "display" }, false],
  ])("on %s", async (_, over, shown) => {
    mockApi({ "GET /api/v1/artworks/blue": { body: { ...ARTWORK, ...over } } });
    render(<ArtworkPage />);
    await screen.findByRole("heading", { name: "Blue" });
    expect(screen.queryByText("Certificate of authenticity included") !== null).toBe(shown);
  });
});
