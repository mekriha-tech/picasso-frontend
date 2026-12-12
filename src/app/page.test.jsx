import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import LandingPage from "./page";

vi.mock("@/lib/catalogue-server", () => ({ getLandingData: async () => ({ artworks: { items: [] } }) }));
vi.mock("@/components/home/LandingGate", () => ({ default: ({ children }) => children }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }), usePathname: () => "/" }));

describe("landing page", () => {
  it("leads into the gallery and keeps Sign up in the header", async () => {
    render(await LandingPage());
    expect(screen.getByRole("link", { name: "Enter Gallery" })).toHaveAttribute("href", "/gallery");
    expect(screen.getByRole("link", { name: "Sign up" })).toHaveAttribute("href", "/signup");
    expect(screen.queryByText("Join Canvico")).not.toBeInTheDocument();
  });
});
