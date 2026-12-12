import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import HomeHeader from "./HomeHeader";
import SiteHeader from "./SiteHeader";
import { getAccessToken } from "@/lib/auth-api";
import { ARTIST_ME, BUYER_ME, loggedIn, mockApi, resetSession } from "@/test/api-mock";

const nav = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: nav.push, replace: vi.fn() }) }));

const ME = "GET /api/v1/auth/me";
const PROFILE = "GET /api/v1/me/artist-profile";
const OVERVIEW = "GET /api/v1/studio/overview";
const approved = { body: { by_status: { published: 1 } } };

const open = async (user) => user.click(screen.getByRole("button", { name: "Account menu" }));
const hrefs = () => screen.getAllByRole("link").map((a) => [a.textContent, a.getAttribute("href")]);

beforeEach(() => nav.push.mockClear());
afterEach(resetSession);

describe("artist menu", () => {
  it("lists the studio entries, the public page and Logout, and nothing unbuilt", async () => {
    const api = mockApi({ [OVERVIEW]: approved, [PROFILE]: { body: { slug: "elena-frost" } } });
    const user = userEvent.setup();
    render(<HomeHeader user={ARTIST_ME} onSearch={vi.fn()} onSignOut={vi.fn()} />);
    expect(screen.getByRole("link", { name: "Studio" })).toHaveAttribute("href", "/studio");
    expect(api.fn).not.toHaveBeenCalled();

    await open(user);
    expect(screen.getByText("Elena Frost")).toBeInTheDocument();
    expect(screen.getByText("Artist")).toBeInTheDocument();
    await screen.findByRole("link", { name: "View my public page" });
    expect(hrefs()).toEqual(
      expect.arrayContaining([
        ["Artist Studio", "/studio"],
        ["My Artworks", "/studio/artworks"],
        ["Edit profile", "/studio/profile"],
        ["View my public page", "/artists/elena-frost"],
        ["Password", "/account/password"],
        ["My orders", "/orders"],
        ["My wishlist", "/wishlist"],
      ]),
    );
    expect(screen.getByRole("button", { name: "Logout" })).toBeInTheDocument();
    expect(screen.queryByText(/soon|order history|settings|stats/i)).not.toBeInTheDocument();
  });

  it("leaves the public page entry out when the profile cannot be read", async () => {
    mockApi({ [OVERVIEW]: approved, [PROFILE]: { status: 500, body: { detail: "Boom" } } });
    const user = userEvent.setup();
    render(<HomeHeader user={ARTIST_ME} onSearch={vi.fn()} onSignOut={vi.fn()} />);
    await open(user);
    expect(screen.getByRole("link", { name: "Artist Studio" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "View my public page" })).not.toBeInTheDocument();
  });

  it("works from the keyboard: Enter opens, Tab reaches the entries, Escape returns focus", async () => {
    mockApi({ [OVERVIEW]: approved, [PROFILE]: { body: { slug: "elena-frost" } } });
    const user = userEvent.setup();
    render(<HomeHeader user={ARTIST_ME} onSearch={vi.fn()} onSignOut={vi.fn()} />);
    const button = screen.getByRole("button", { name: "Account menu" });
    button.focus();
    await user.keyboard("{Enter}");
    expect(button).toHaveAttribute("aria-expanded", "true");
    await user.tab();
    expect(screen.getByRole("link", { name: "Artist Studio" })).toHaveFocus();
    await user.keyboard("{Escape}");
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(button).toHaveFocus();
  });

  it("closes on an outside click and when focus tabs away", async () => {
    mockApi({ [OVERVIEW]: approved, [PROFILE]: { body: { slug: "elena-frost" } } });
    const user = userEvent.setup();
    render(
      <>
        <HomeHeader user={ARTIST_ME} onSearch={vi.fn()} onSignOut={vi.fn()} />
        <button type="button">Elsewhere</button>
      </>,
    );
    const button = screen.getByRole("button", { name: "Account menu" });
    await open(user);
    await user.click(screen.getByRole("button", { name: "Elsewhere" }));
    expect(button).toHaveAttribute("aria-expanded", "false");

    await open(user);
    await screen.findByRole("link", { name: "View my public page" });
    screen.getByRole("button", { name: "Logout" }).focus();
    await user.tab();
    expect(button).toHaveAttribute("aria-expanded", "false");
  });
});

describe("artist with nothing approved yet", () => {
  it("has no public page entry", async () => {
    const api = mockApi({ [PROFILE]: { body: { slug: "elena-frost" } }, [OVERVIEW]: { body: { by_status: { draft: 2, pending_review: 1 } } } });
    const user = userEvent.setup();
    render(<HomeHeader user={ARTIST_ME} onSearch={vi.fn()} onSignOut={vi.fn()} />);
    await open(user);
    await vi.waitFor(() => expect(api.calls(OVERVIEW)).toHaveLength(1));
    expect(screen.getByRole("link", { name: "Edit profile" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "View my public page" })).not.toBeInTheDocument();
  });
});

describe("non-artist menu", () => {
  it("shows the name, a Password link and Logout, with no studio link or profile request", async () => {
    const api = mockApi({});
    const onSignOut = vi.fn();
    const user = userEvent.setup();
    render(<HomeHeader user={BUYER_ME} onSearch={vi.fn()} onSignOut={onSignOut} />);
    await open(user);
    expect(screen.getByText("Collector")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /studio|artworks|profile|public page/i })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Password" })).toHaveAttribute("href", "/account/password");
    expect(screen.getByRole("link", { name: "My orders" })).toHaveAttribute("href", "/orders");
    expect(screen.getByRole("link", { name: "My wishlist" })).toHaveAttribute("href", "/wishlist");
    expect(screen.getByRole("link", { name: "Ask a question" })).toHaveAttribute("href", "/questions");
    expect(screen.getByRole("link", { name: "Notifications" })).toHaveAttribute("href", "/notifications");
    await user.click(screen.getByRole("button", { name: "Logout" }));
    expect(onSignOut).toHaveBeenCalled();
    // Only the bell asks for anything: no artist profile is read for a collector.
    expect(api.fn.mock.calls.filter(([url]) => !String(url).includes("/me/notifications"))).toEqual([]);
  });
});

describe("admin menu", () => {
  it("has My wishlist too", async () => {
    const user = userEvent.setup();
    render(<HomeHeader user={{ ...BUYER_ME, is_admin: true }} onSearch={vi.fn()} onSignOut={vi.fn()} />);
    await open(user);
    expect(screen.getByRole("link", { name: "My wishlist" })).toHaveAttribute("href", "/wishlist");
  });
});

describe("account menu on the other public headers", () => {
  const guest = <a href="/login">Log in</a>;

  it("shows visitors the guest links and makes no auth request", () => {
    const api = mockApi({});
    render(<SiteHeader guest={guest} />);
    expect(screen.getByRole("link", { name: "Log in" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Account menu" })).not.toBeInTheDocument();
    expect(api.fn).not.toHaveBeenCalled();
  });

  it("swaps them for the menu when signed in, and back after Logout", async () => {
    loggedIn();
    mockApi({
      [ME]: { body: ARTIST_ME },
      [OVERVIEW]: approved, [PROFILE]: { body: { slug: "elena-frost" } },
      "POST /api/v1/auth/logout": { status: 204 },
    });
    const user = userEvent.setup();
    render(<SiteHeader guest={guest} right={<a href="/home">Gallery</a>} />);
    await screen.findByRole("button", { name: "Account menu" });
    expect(screen.queryByRole("link", { name: "Log in" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Gallery" })).toBeInTheDocument();

    await open(user);
    await user.click(screen.getByRole("button", { name: "Logout" }));
    await waitFor(() => expect(nav.push).toHaveBeenCalledWith("/"));
    expect(getAccessToken()).toBeNull();
    expect(screen.getByRole("link", { name: "Log in" })).toBeInTheDocument();
  });
});
