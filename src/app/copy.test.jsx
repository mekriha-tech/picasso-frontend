import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { metadata } from "./layout";
import ArtworkCard from "@/components/ArtworkCard";
import { HomeFooter, RailCard } from "@/components/home/Rails";
import VrPreview from "@/components/home/VrPreview";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }), usePathname: () => "/" }));

// Canvico has no auctions or bidding: its copy must not say it does. (Buying is real since the
// checkout shipped, and the headline says so.)
const CLAIMS = /auction|\bbid|\bcollect,/i;

describe("honest copy", () => {
  it("makes no such claim in the page title or description", () => {
    expect(`${metadata.title.default} ${metadata.description}`).not.toMatch(CLAIMS);
  });

  it("makes none in the footer, the gallery preview or the tags of an auction listing", () => {
    const work = { id: "1", slug: "blue", title: "Blue", listing_type: "auction", badge: "auction", artist: {} };
    const { container } = render(
      <>
        <HomeFooter />
        <VrPreview />
        <RailCard artwork={work} />
        <ArtworkCard artwork={work} />
      </>,
    );
    expect(screen.getByText("Showcase")).toBeInTheDocument();
    expect(container.textContent).not.toMatch(CLAIMS);
  });
});
