import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import GalleryPage, { metadata } from "./page";
import { BUYER_ME, loggedIn, mockApi, resetSession } from "@/test/api-mock";

const nav = vi.hoisted(() => ({ router: { push: vi.fn(), replace: vi.fn() } }));
vi.mock("next/navigation", () => ({ useRouter: () => nav.router, usePathname: () => "/gallery" }));

afterEach(() => {
  resetSession();
  nav.router.replace.mockClear();
});

describe("VR gallery", () => {
  it("is open to a guest, with a way to log in and come back", async () => {
    const api = mockApi({});
    render(<GalleryPage />);
    expect(screen.getByTitle("Canvico VR Gallery")).toBeInTheDocument();
    expect(await screen.findByRole("link", { name: "Log in to explore more galleries" })).toHaveAttribute("href", "/login?next=%2Fgallery");
    expect(screen.getByRole("link", { name: "Sign up" })).toHaveAttribute("href", "/signup?next=%2Fgallery");
    expect(nav.router.replace).not.toHaveBeenCalled();
    expect(api.fn).not.toHaveBeenCalled();
  });

  it("shows a signed-in visitor no login prompt", async () => {
    loggedIn();
    mockApi({
      "GET /api/v1/auth/me": { body: BUYER_ME },
      "GET /api/v1/me/notifications": { body: { items: [], unread_count: 0 } },
    });
    render(<GalleryPage />);
    await waitFor(() => expect(screen.getByRole("link", { name: "← Home" })).toHaveAttribute("href", "/home"));
    expect(screen.queryByRole("link", { name: "Log in to explore more galleries" })).not.toBeInTheDocument();
  });

  it("can be indexed", () => {
    expect(metadata.robots).toBeUndefined();
    expect(metadata.alternates.canonical).toBe("/gallery");
  });
});
