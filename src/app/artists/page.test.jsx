import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ArtistsPage from "./page";
import { mockApi, resetSession } from "@/test/api-mock";

vi.mock("next/navigation", () => ({ usePathname: () => "/artists", useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));

const A = (slug, tier) => ({ slug, display_name: slug.toUpperCase(), tier });
const reply = (req) => ({
  body: { items: req.url.includes("tier=master") ? [A("mia", "master")] : [A("eli", "emerging")], next_cursor: null },
});

beforeEach(() => window.history.replaceState(null, "", "/artists"));
afterEach(resetSession);

describe("/artists", () => {
  it("shows Masters and Emerging Artists as separate sections, one request each", async () => {
    const api = mockApi({ "GET /api/v1/artists": reply });
    render(<ArtistsPage />);
    const masters = await screen.findByRole("region", { name: "Master Artists" });
    const emerging = await screen.findByRole("region", { name: "Emerging Artists" });
    expect(await within(masters).findByText("MIA")).toBeInTheDocument();
    expect(within(masters).queryByText("ELI")).not.toBeInTheDocument();
    expect(await within(emerging).findByText("ELI")).toBeInTheDocument();
    expect(within(masters).getByText("Master Artist")).toBeInTheDocument();
    expect(within(emerging).queryByText("Master Artist")).not.toBeInTheDocument();
    expect(api.calls("GET /api/v1/artists").map((c) => c.url)).toEqual(
      expect.arrayContaining([expect.stringContaining("tier=master"), expect.stringContaining("tier=emerging")]),
    );
  });

  it("opens on one tier from ?tier=, and switches with the buttons", async () => {
    window.history.replaceState(null, "", "/artists?tier=emerging");
    mockApi({ "GET /api/v1/artists": reply });
    const user = userEvent.setup();
    render(<ArtistsPage />);
    expect(await screen.findByRole("region", { name: "Emerging Artists" })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Master Artists" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Master Artists" }));
    expect(await screen.findByRole("region", { name: "Master Artists" })).toBeInTheDocument();
    await waitFor(() => expect(window.location.search).toBe("?tier=master"));
  });

  it("leaves no empty Emerging section when there is nobody in it", async () => {
    mockApi({ "GET /api/v1/artists": (req) => ({ body: { items: req.url.includes("tier=master") ? [A("mia", "master")] : [], next_cursor: null } }) });
    render(<ArtistsPage />);
    expect(await screen.findByRole("region", { name: "Master Artists" })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Emerging Artists" })).not.toBeInTheDocument();
    expect(screen.queryByText(/Start your collection|No artists to show/)).not.toBeInTheDocument();
  });

  it("says there is nobody yet when both tiers are empty", async () => {
    mockApi({ "GET /api/v1/artists": { body: { items: [], next_cursor: null } } });
    render(<ArtistsPage />);
    expect(await screen.findByText("No artists to show yet.")).toBeInTheDocument();
  });

  it("says the same trust line for everyone", async () => {
    mockApi({ "GET /api/v1/artists": reply });
    render(<ArtistsPage />);
    expect(await screen.findByText(/Every artist and artwork is reviewed by Canvico/)).toBeInTheDocument();
  });
});
