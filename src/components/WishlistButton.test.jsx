import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import WishlistButton from "./WishlistButton";
import { loggedIn, mockApi, resetSession } from "@/test/api-mock";

const nav = vi.hoisted(() => ({ router: { push: vi.fn(), replace: vi.fn() } }));
vi.mock("next/navigation", () => ({ useRouter: () => nav.router, usePathname: () => "/artworks/blue" }));

const W = "/api/v1/me/wishlist/w-1";
const art = (over = {}) => ({ id: "w-1", title: "Blue", in_wishlist: false, ...over });
afterEach(() => {
  resetSession();
  nav.router.push.mockClear();
});

describe("WishlistButton", () => {
  it("adds: shows a filled heart at once, calls POST, and is labelled Remove from wishlist", async () => {
    loggedIn();
    let release;
    const api = mockApi({ [`POST ${W}`]: () => new Promise((r) => (release = () => r({ body: { artwork_id: "w-1", in_wishlist: true } }))) });
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<WishlistButton artwork={art()} onChange={onChange} />);
    const btn = screen.getByRole("button", { name: "Add to wishlist" });
    expect(btn).toHaveAttribute("aria-pressed", "false");
    await user.click(btn);
    expect(await screen.findByRole("button", { name: "Remove from wishlist" })).toHaveAttribute("aria-pressed", "true"); // before the answer
    release();
    await waitFor(() => expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ id: "w-1" }), true));
    expect(api.calls(`POST ${W}`)).toHaveLength(1);
  });

  it("removes with DELETE when it starts filled", async () => {
    loggedIn();
    const api = mockApi({ [`DELETE ${W}`]: { status: 204 } });
    const user = userEvent.setup();
    render(<WishlistButton artwork={art({ in_wishlist: true })} />);
    await user.click(screen.getByRole("button", { name: "Remove from wishlist" }));
    expect(await screen.findByRole("button", { name: "Add to wishlist" })).toHaveAttribute("aria-pressed", "false");
    expect(api.calls(`DELETE ${W}`)).toHaveLength(1);
  });

  it("rolls back with a quiet message when the call fails", async () => {
    loggedIn();
    mockApi({ [`POST ${W}`]: { status: 500, body: { detail: "boom" } } });
    const user = userEvent.setup();
    render(<WishlistButton artwork={art()} />);
    await user.click(screen.getByRole("button", { name: "Add to wishlist" }));
    expect(await screen.findByText("Couldn’t update your wishlist. Please try again.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add to wishlist" })).toHaveAttribute("aria-pressed", "false");
  });

  it("shows the backend's words when the wishlist is full", async () => {
    loggedIn();
    mockApi({ [`POST ${W}`]: { status: 409, body: { detail: "Your wishlist is full" } } });
    const user = userEvent.setup();
    render(<WishlistButton artwork={art()} />);
    await user.click(screen.getByRole("button", { name: "Add to wishlist" }));
    expect(await screen.findByText("Your wishlist is full")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add to wishlist" })).toBeInTheDocument();
  });

  it("sends a logged-out visitor to login and back, without calling the API", async () => {
    const api = mockApi({});
    const user = userEvent.setup();
    render(<WishlistButton artwork={art()} />);
    await user.click(screen.getByRole("button", { name: "Add to wishlist" }));
    await waitFor(() => expect(nav.router.push).toHaveBeenCalledWith("/login?next=%2Fartworks%2Fblue"));
    expect(api.all().filter((c) => c.key.includes("wishlist"))).toHaveLength(0);
    expect(screen.getByRole("button", { name: "Add to wishlist" })).toHaveAttribute("aria-pressed", "false");
  });

  it("ignores a second click while the first is in flight", async () => {
    loggedIn();
    let release;
    const api = mockApi({ [`POST ${W}`]: () => new Promise((r) => (release = () => r({ body: {} }))) });
    const user = userEvent.setup();
    render(<WishlistButton artwork={art()} />);
    await user.click(screen.getByRole("button"));
    await user.click(screen.getByRole("button"));
    release();
    await waitFor(() => expect(api.calls(`POST ${W}`)).toHaveLength(1));
  });

  it("the pill variant is a labelled button for the artwork page", async () => {
    render(<WishlistButton artwork={art({ in_wishlist: true })} variant="pill" />);
    expect(screen.getByRole("button", { name: "Remove from wishlist" })).toHaveAttribute("aria-pressed", "true");
  });
});
