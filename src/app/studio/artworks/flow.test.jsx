import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import EditArtworkPage from "./[id]/page";
import NewArtworkPage from "./new/page";
import MyArtworksPage from "./page";
import SessionGuard from "@/components/SessionGuard";
import { ARTIST_ME, imageFile, loggedIn, mockApi, mockUploads, resetSession } from "@/test/api-mock";

const nav = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), id: "w-1" }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: nav.push, replace: nav.replace }),
  useParams: () => ({ id: nav.id }),
  usePathname: () => "/studio/artworks",
}));

const BASE = "/api/v1/studio/artworks";
const CARD = { id: "w-1", slug: "dawn", title: "Dawn", listing_type: "sale", status: "draft", primary_image_url: null };

beforeEach(() => {
  loggedIn();
  nav.id = "w-1";
  window.history.replaceState({}, "", "/studio/artworks");
});
afterEach(resetSession);

describe("My artworks list", () => {
  it("shows status badges and filters by listing type", async () => {
    const api = mockApi({
      [`GET ${BASE}`]: (req) => ({
        body: {
          items: req.url.includes("listing_type=display")
            ? []
            : [CARD, { ...CARD, id: "w-2", title: "Dusk", status: "sold" }],
          next_cursor: null,
        },
      }),
    });
    const user = userEvent.setup();
    render(<MyArtworksPage />);
    expect(await screen.findByRole("link", { name: /Dawn/ })).toHaveAttribute("href", "/studio/artworks/w-1");
    expect(screen.getByText("Draft")).toBeInTheDocument();
    expect(screen.getByText("Sold")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /auction/i })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "On display" }));
    expect(await screen.findByText("No artworks of this type yet.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "On display" })).toHaveAttribute("aria-pressed", "true");
    expect(api.all().at(-1).url).toContain("listing_type=display");
  });

  it("has an empty state linking to create", async () => {
    mockApi({ [`GET ${BASE}`]: { body: { items: [], next_cursor: null } } });
    render(<MyArtworksPage />);
    expect(await screen.findByRole("link", { name: "Add your first artwork" })).toHaveAttribute(
      "href",
      "/studio/artworks/new",
    );
  });

  it("pages through with the cursor", async () => {
    const api = mockApi({
      [`GET ${BASE}`]: (req) => ({
        body: req.url.includes("cursor=abc")
          ? { items: [{ ...CARD, id: "w-2", title: "Dusk" }], next_cursor: null }
          : { items: [CARD], next_cursor: "abc" },
      }),
    });
    const user = userEvent.setup();
    render(<MyArtworksPage />);
    await user.click(await screen.findByRole("button", { name: "Load more" }));
    expect(await screen.findByRole("link", { name: /Dusk/ })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Dawn/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Load more" })).not.toBeInTheDocument();
    expect(api.all().at(-1).url).toContain("cursor=abc");
  });

  it("shows a removed artwork as read-only", async () => {
    mockApi({
      [`GET ${BASE}/w-1`]: { body: { ...CARD, status: "removed" } },
      [`GET ${BASE}/w-1/images`]: { body: [] },
    });
    render(<EditArtworkPage />);
    expect(await screen.findByText(/has been removed and can.t be changed/)).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("redirects a temporary-password user through the global 403 handler", async () => {
    mockApi({
      "GET /api/v1/auth/me": { body: ARTIST_ME },
      [`GET ${BASE}`]: { status: 403, body: { detail: "password_change_required" } },
    });
    render(
      <SessionGuard>
        <MyArtworksPage />
      </SessionGuard>,
    );
    await waitFor(() => expect(nav.replace).toHaveBeenCalledWith(expect.stringMatching(/^\/change-password/)));
  });
});

describe("foreign or unknown artwork", () => {
  it.each([404, 422])("shows a not-found page on %s without asking for its images", async (status) => {
    const api = mockApi({ [`GET ${BASE}/w-1`]: { status, body: { detail: "Artwork not found" } } });
    render(<EditArtworkPage />);
    expect(await screen.findByRole("heading", { name: "Artwork not found" })).toBeInTheDocument();
    expect(api.calls(`GET ${BASE}/w-1/images`)).toHaveLength(0);
  });

  it("shows other failures as errors, not as not-found", async () => {
    mockApi({ [`GET ${BASE}/w-1`]: { status: 500, body: { detail: "Boom" } } });
    render(<EditArtworkPage />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Boom");
  });
});

describe("full cycle: create draft, add a photo, retitle, publish, unlist", () => {
  it("works end to end against a stateful fake API", async () => {
    let artwork = null;
    const images = [];
    mockApi({
      [`POST ${BASE}`]: (req) => {
        artwork = { id: "w-1", slug: "dawn", status: "draft", sold: false, medium: null, year: null, price: null, ...req.body };
        return { status: 201, body: artwork };
      },
      [`GET ${BASE}/w-1`]: () => ({ body: artwork }),
      [`GET ${BASE}/w-1/images`]: () => ({ body: images }),
      // A never-published artwork gets a new slug when its title changes (frontend#31).
      [`PATCH ${BASE}/w-1`]: (req) => {
        const slug = req.body.title ? req.body.title.toLowerCase() : artwork.slug;
        return { body: (artwork = { ...artwork, ...req.body, slug }) };
      },
      [`POST ${BASE}/w-1/publish`]: () => ({ body: (artwork = { ...artwork, status: "published" }) }),
      [`POST ${BASE}/w-1/unlist`]: () => ({ body: (artwork = { ...artwork, status: "unlisted" }) }),
    });
    mockUploads(() => {
      const image = { id: "i-1", url: "https://cdn.example/i.webp", preview_url: null, sort_order: 0, is_primary: true };
      images.push(image);
      return { status: 201, body: { uploaded: [image], failed: [] } };
    });
    const user = userEvent.setup();

    const created = render(<NewArtworkPage />);
    await user.type(screen.getByLabelText(/^Title/), "Dawn");
    await user.type(screen.getByLabelText("Price (₹)"), "16000");
    await user.click(screen.getByRole("button", { name: "Create draft" }));
    await waitFor(() => expect(nav.push).toHaveBeenCalledWith("/studio/artworks/w-1"));
    created.unmount();

    render(<EditArtworkPage />);
    expect(await screen.findByRole("button", { name: "Publish" })).toBeDisabled();
    await user.upload(screen.getByLabelText("Choose photos to upload"), imageFile());
    await screen.findByText("Main photo");

    await user.clear(screen.getByLabelText(/^Title/));
    await user.type(screen.getByLabelText(/^Title/), "Dusk");
    await user.type(screen.getByLabelText("Year"), "2025");
    await user.type(screen.getByLabelText("Medium"), "Oil");
    expect(screen.getByRole("button", { name: "Publish" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Publish" })).toBeEnabled());

    await user.click(screen.getByRole("button", { name: "Publish" }));
    expect(await screen.findByRole("link", { name: "View it" })).toHaveAttribute("href", "/artworks/dusk");
    await user.click(screen.getByRole("button", { name: "Unlist" }));
    expect(await screen.findByText("Unlisted")).toBeInTheDocument();
  });
});
