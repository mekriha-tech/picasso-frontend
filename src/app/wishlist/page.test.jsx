import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import WishlistPage from "./page";
import { BUYER_ME, loggedIn, mockApi, resetSession } from "@/test/api-mock";

const nav = vi.hoisted(() => ({ router: { push: vi.fn(), replace: vi.fn() } }));
vi.mock("next/navigation", () => ({ useRouter: () => nav.router, usePathname: () => "/wishlist" }));

const ME = "GET /api/v1/auth/me";
const LIST = "GET /api/v1/me/wishlist";
const card = (id) => ({ id, slug: id, title: `Work ${id}`, listing_type: "display", in_wishlist: true, artist: { slug: "e", display_name: "E" } });

afterEach(() => {
  resetSession();
  nav.router.replace.mockClear();
});

describe("/wishlist", () => {
  it("sends logged-out visitors to login, and back here afterwards", async () => {
    const api = mockApi({});
    render(<WishlistPage />);
    await waitFor(() => expect(nav.router.replace).toHaveBeenCalledWith("/login?next=%2Fwishlist"));
    expect(api.all()).toHaveLength(0);
  });

  it("lists the saved works and loads more", async () => {
    loggedIn();
    const api = mockApi({
      [ME]: { body: BUYER_ME },
      [LIST]: [{ body: { items: [card("a")], next_cursor: "c2" } }, { body: { items: [card("b")], next_cursor: null } }],
    });
    const user = userEvent.setup();
    render(<WishlistPage />);
    expect(await screen.findByText("Work a")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Load more" }));
    expect(await screen.findByText("Work b")).toBeInTheDocument();
    expect(api.calls(LIST)[1].url).toContain("cursor=c2");
    expect(screen.queryByRole("button", { name: "Load more" })).not.toBeInTheDocument();
  });

  it("removes a work when it is un-hearted, down to the empty state", async () => {
    loggedIn();
    mockApi({
      [ME]: { body: BUYER_ME },
      [LIST]: { body: { items: [card("a")], next_cursor: null } },
      "DELETE /api/v1/me/wishlist/a": { status: 204 },
    });
    const user = userEvent.setup();
    render(<WishlistPage />);
    await user.click(await screen.findByRole("button", { name: "Remove from wishlist" }));
    expect(await screen.findByText(/Your wishlist is empty/)).toBeInTheDocument();
    expect(screen.queryByText("Work a")).not.toBeInTheDocument();
  });

  it("shows an error when the list cannot be loaded", async () => {
    loggedIn();
    mockApi({ [ME]: { body: BUYER_ME }, [LIST]: { status: 500, body: { detail: "Something broke" } } });
    render(<WishlistPage />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Something broke");
  });
});
