import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import LandingPage from "./page";

vi.mock("@/lib/catalogue-server", () => ({ getLandingData: async () => ({ artworks: { items: [] } }) }));
vi.mock("@/components/home/LandingGate", () => ({ default: ({ children }) => children }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }), usePathname: () => "/" }));

describe("landing page", () => {
  it("leads into the gallery and offers one Log in button, no Sign up", async () => {
    render(await LandingPage());
    expect(screen.getByRole("link", { name: "Enter Gallery" })).toHaveAttribute("href", "/gallery");
    expect(screen.getByRole("link", { name: "Log in" })).toHaveAttribute("href", "/login");
    expect(screen.queryByRole("link", { name: /sign up/i })).not.toBeInTheDocument();
    expect(screen.queryByText("Join Canvico")).not.toBeInTheDocument();
  });

  it("shows the gallery banner right after the introduction, without a second gallery button", async () => {
    render(await LandingPage());
    expect(screen.getAllByRole("heading").map((h) => h.textContent).slice(1, 3)).toEqual(["Walk through the gallery", "A first look"]);
    expect(screen.queryByRole("link", { name: /enter the gallery/i })).not.toBeInTheDocument();
  });
});
