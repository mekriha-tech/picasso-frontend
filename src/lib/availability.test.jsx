import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import ArtworkPage from "@/app/artworks/[slug]/page";
import ArtworkCard from "@/components/ArtworkCard";
import ArtworkSlider from "@/components/ArtworkSlider";
import { RailCard } from "@/components/home/Rails";
import { mockApi, resetSession } from "@/test/api-mock";

vi.mock("next/navigation", () => ({
  useParams: () => ({ slug: "blue" }),
  usePathname: () => "/artworks/blue",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

// What the API returns for a work on sale; the cases below are the ways it can be unavailable.
const WORK = {
  id: "w-1", slug: "blue", title: "Blue", listing_type: "sale", status: "published", sold: false,
  badge: "For Sale", price: "16000.00", primary_image_url: "https://cdn.example/b.webp",
  artist: { slug: "e", display_name: "E" },
};

const CASES = [
  ["status sold with sold: false (the production bug)", { status: "sold" }, "Sold"],
  ["sold: true with another status", { sold: true }, "Sold"],
  ["sold, as the fixed backend sends it", { status: "sold", sold: true, listing_type: "display", price: null, sold_price: "15000.00", badge: "Sold" }, "Sold"],
  ["reserved", { status: "reserved" }, "Reserved"],
];

afterEach(resetSession);

async function page(work) {
  mockApi({ "GET /api/v1/artworks/blue": { body: work } });
  render(<ArtworkPage />);
  await screen.findByRole("heading", { name: "Blue" });
}

describe.each(CASES)("%s", (_, overrides, label) => {
  const work = { ...WORK, ...overrides };

  it.each([
    ["home rail", () => <RailCard artwork={work} />],
    ["card", () => <ArtworkCard artwork={work} />],
    ["slider", () => <ArtworkSlider works={[work]} label="Paintings" />],
  ])("is tagged on the %s", (__, view) => {
    render(view());
    expect(screen.getByText(label)).toBeInTheDocument();
    expect(screen.queryByText(/^(sale|for sale)$/i)).not.toBeInTheDocument();
  });

  it("has no Buy now on its page", async () => {
    await page(work);
    expect(screen.getByText(label)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Buy now" })).not.toBeInTheDocument();
  });
});

describe("a work that is still available", () => {
  it("keeps Buy now and the sale tag, with no tag in the slider", async () => {
    await page(WORK);
    expect(screen.getByRole("button", { name: "Buy now" })).toBeInTheDocument();
    render(<RailCard artwork={WORK} />);
    expect(screen.getByText("Sale")).toBeInTheDocument();
    render(<ArtworkSlider works={[WORK]} label="Paintings" />);
    expect(screen.queryByText(/^(sold|reserved)$/i)).not.toBeInTheDocument();
  });

  it.each(["sold", "reserved"])("offers no bid once an auction work is %s", async (status) => {
    await page({ ...WORK, listing_type: "auction", status });
    expect(screen.queryByRole("button", { name: "Place a bid" })).not.toBeInTheDocument();
  });
});
