import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import LandingPage from "./page";

const work = { id: "w-1", slug: "dawn", title: "Dawn", listing_type: "display", artist: { slug: "mia", display_name: "Mia", tier: "master" } };
vi.mock("@/lib/catalogue-server", () => ({
  getLandingData: async () => ({ artworks: { items: [work] }, masters: { items: [work] }, emerging: { items: [] } }),
}));
vi.mock("@/components/home/LandingGate", () => ({ default: ({ children }) => children }));
vi.mock("@/components/home/SiteHeader", () => ({ default: () => null }));
vi.mock("@/components/home/VrPreview", () => ({ default: () => null }));

describe("landing with only Master artists", () => {
  it("shows the Masters row and no Emerging heading", async () => {
    render(await LandingPage());
    expect(screen.getByRole("heading", { name: "Master Artists" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Emerging Artists" })).not.toBeInTheDocument();
  });
});
