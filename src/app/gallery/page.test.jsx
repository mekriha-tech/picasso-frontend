import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import GalleryPage, { metadata } from "./page";
import { BUYER_ME, loggedIn, mockApi, resetSession } from "@/test/api-mock";

const nav = vi.hoisted(() => ({ router: { push: vi.fn(), replace: vi.fn() } }));
vi.mock("next/navigation", () => ({ useRouter: () => nav.router, usePathname: () => "/gallery" }));

afterEach(() => {
  window.history.replaceState(null, "", "/");
  resetSession();
  nav.router.replace.mockClear();
});

const card = (slug, over) => ({ slug, title: `Room ${slug}`, viewer_kind: "vendor_embed", description: null, cover_image_url: null, locked: false, ...over });
const open = (slug, over) => ({ ...card(slug), vr_tour_url: `https://tour.example/${slug}`, ...over });
const LIST = "GET /api/v1/exhibitions";
const empty = { [LIST]: { body: { items: [] } } };
const signedInRoutes = {
  "GET /api/v1/auth/me": { body: BUYER_ME },
  "GET /api/v1/me/notifications": { body: { items: [], unread_count: 0 } },
};
const show = async () => render(await GalleryPage());

describe("VR gallery with no published galleries", () => {
  it("shows the built-in one to a guest, with a way to log in and come back", async () => {
    const api = mockApi(empty);
    await show();
    expect(screen.getByTitle("Canvico VR Gallery")).toBeInTheDocument();
    expect(await screen.findByRole("link", { name: "Log in to discover more" })).toHaveAttribute("href", "/login?next=%2Fgallery");
    expect(screen.getByRole("link", { name: "Log in" })).toHaveAttribute("href", "/login?next=%2Fgallery");
    expect(screen.queryByRole("link", { name: /sign up/i })).not.toBeInTheDocument();
    expect(nav.router.replace).not.toHaveBeenCalled();
    expect(api.calls("POST /api/v1/auth/refresh")).toHaveLength(0);
  });

  it("also when the API cannot be reached", async () => {
    mockApi({ [LIST]: { networkError: true } });
    await show();
    expect(screen.getByTitle("Canvico VR Gallery")).toBeInTheDocument();
  });

  it("shows a signed-in visitor no login prompt", async () => {
    loggedIn();
    mockApi({ ...empty, ...signedInRoutes });
    await show();
    await waitFor(() => expect(screen.getByRole("link", { name: "← Home" })).toHaveAttribute("href", "/home"));
    expect(screen.queryByRole("link", { name: "Log in to discover more" })).not.toBeInTheDocument();
  });

  it("can be indexed", () => {
    expect(metadata.robots).toBeUndefined();
    expect(metadata.alternates.canonical).toBe("/gallery");
  });
});

describe("published galleries", () => {
  const guestRoutes = {
    [LIST]: { body: { items: [card("one"), card("two", { locked: true })] } },
    "GET /api/v1/exhibitions/one": { body: open("one") },
  };

  it("opens the first for a guest and locks the others", async () => {
    mockApi(guestRoutes);
    await show();
    expect(screen.getByTitle("Room one")).toHaveAttribute("src", "https://tour.example/one");
    expect(await screen.findByRole("link", { name: "Log in to enter Room two" })).toHaveAttribute("href", "/login?next=%2Fgallery%3Fg%3Dtwo");
  });

  it("offers a guest the login with the open gallery, also when it is the only one, and in full screen", async () => {
    vi.spyOn(navigator, "userAgent", "get").mockReturnValue("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)");
    mockApi({ [LIST]: { body: { items: [card("one")] } }, "GET /api/v1/exhibitions/one": { body: open("one") } });
    const user = userEvent.setup();
    await show();
    const prompt = await screen.findByRole("link", { name: "Log in to discover more" });
    expect(prompt).toHaveAttribute("href", "/login?next=%2Fgallery");
    // Above the viewer.
    expect(prompt.compareDocumentPosition(screen.getByTitle("Room one")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Full screen" }));
    const inside = within(screen.getByRole("dialog")).getByRole("link", { name: "Log in to discover more" });
    expect(inside).toHaveAttribute("href", "/login?next=%2Fgallery");
  });

  it("shows a signed-in visitor no login prompt on an open gallery", async () => {
    loggedIn();
    mockApi({ ...signedInRoutes, [LIST]: { body: { items: [card("one")] } }, "GET /api/v1/exhibitions/one": { body: open("one") } });
    await show();
    await waitFor(() => expect(screen.getByRole("link", { name: "← Home" })).toHaveAttribute("href", "/home"));
    expect(screen.queryByRole("link", { name: "Log in to discover more" })).not.toBeInTheDocument();
  });

  it("never asks for a locked gallery, even when its address is opened", async () => {
    window.history.replaceState(null, "", "/gallery?g=two");
    const api = mockApi(guestRoutes);
    await show();
    expect(await screen.findByRole("link", { name: "Log in to enter" })).toHaveAttribute("href", "/login?next=%2Fgallery%3Fg%3Dtwo");
    expect(api.calls("GET /api/v1/exhibitions/two")).toHaveLength(0);
    expect(screen.queryByTitle("Room two")).not.toBeInTheDocument();
  });

  it("lets a signed-in visitor enter any, sending the token, and hangs our own rooms in order", async () => {
    loggedIn();
    const work = (id, wall_position) => ({ id, slug: id, title: `Work ${id}`, wall_position, artist: { display_name: "E" } });
    const api = mockApi({
      ...signedInRoutes,
      [LIST]: { body: { items: [card("one"), card("two", { viewer_kind: "first_party" })] } },
      "GET /api/v1/exhibitions/one": { body: open("one") },
      "GET /api/v1/exhibitions/two": { body: { ...card("two", { viewer_kind: "first_party" }), artworks: [work("b", null), work("a", 1)] } },
    });
    const user = userEvent.setup();
    await show();
    await user.click(await screen.findByRole("button", { name: "Enter Room two" }));
    await screen.findByRole("heading", { name: "Work a" });
    expect(screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual(["Work a", "Work b", "Room one"]);
    expect(api.calls("GET /api/v1/exhibitions/two")[0].headers.Authorization).toMatch(/^Bearer /);
  });

  it("falls back to the guest view when the session cannot be refreshed", async () => {
    loggedIn();
    mockApi({
      [LIST]: (req) => (req.headers.Authorization ? { status: 401, body: { detail: "Not authenticated" } } : guestRoutes[LIST]),
      "GET /api/v1/exhibitions/one": (req) => (req.headers.Authorization ? { status: 401, body: { detail: "Not authenticated" } } : guestRoutes["GET /api/v1/exhibitions/one"]),
      "POST /api/v1/auth/refresh": { status: 401, body: { detail: "Invalid refresh token" } },
      "GET /api/v1/auth/me": { status: 401, body: { detail: "Not authenticated" } },
      "GET /api/v1/me/notifications": { status: 401, body: { detail: "Not authenticated" } },
    });
    await show();
    expect(await screen.findByTitle("Room one")).toBeInTheDocument();
  });

  it("lets a headset use the embed and offers the tour in its own tab", async () => {
    mockApi(guestRoutes);
    await show();
    expect(screen.getByTitle("Room one").getAttribute("allow")).toBe("fullscreen; autoplay; xr-spatial-tracking");
    const link = screen.getByRole("link", { name: "Open in a new tab (best for VR headsets)" });
    expect(link).toHaveAttribute("href", "https://tour.example/one");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
    expect(screen.getByText(/Using a VR headset\?/)).toHaveTextContent("then look for the VR or Enter VR button inside it.");
  });

  it("has no headset link for a locked gallery or one of our own rooms", async () => {
    window.history.replaceState(null, "", "/gallery?g=two");
    mockApi(guestRoutes);
    const locked = await show();
    await screen.findByRole("link", { name: "Log in to enter" });
    expect(screen.queryByRole("link", { name: "Open in a new tab (best for VR headsets)" })).not.toBeInTheDocument();
    locked.unmount();
    window.history.replaceState(null, "", "/");
    const ours = card("own", { viewer_kind: "first_party" });
    mockApi({
      [LIST]: { body: { items: [ours] } },
      "GET /api/v1/exhibitions/own": { body: { ...ours, artworks: [{ id: "a", slug: "a", title: "Work a", wall_position: 1, artist: { display_name: "E" } }] } },
    });
    await show();
    await screen.findByRole("heading", { name: "Work a" });
    expect(screen.queryByRole("link", { name: "Open in a new tab (best for VR headsets)" })).not.toBeInTheDocument();
    expect(screen.queryByText(/Using a VR headset/)).not.toBeInTheDocument();
  });

  it("frames nothing that is not https", async () => {
    mockApi({ [LIST]: { body: { items: [card("one")] } }, "GET /api/v1/exhibitions/one": { body: open("one", { vr_tour_url: "javascript:alert(1)" }) } });
    await show();
    expect(await screen.findByText("This gallery can’t be shown here yet.")).toBeInTheDocument();
  });
});
