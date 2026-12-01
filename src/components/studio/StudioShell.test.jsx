import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import StudioShell from "./StudioShell";
import { ARTIST_ME, BUYER_ME, loggedIn, mockApi, resetSession } from "@/test/api-mock";

const nav = vi.hoisted(() => ({ replace: vi.fn(), push: vi.fn(), pathname: "/studio" }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: nav.replace, push: nav.push }),
  usePathname: () => nav.pathname,
}));

const ME = "GET /api/v1/auth/me";

beforeEach(() => {
  nav.pathname = "/studio";
  window.history.replaceState({}, "", "/studio");
});
afterEach(resetSession);

const renderShell = () =>
  render(
    <StudioShell>
      <p>studio content</p>
    </StudioShell>,
  );

describe("StudioShell gate", () => {
  it("sends logged-out visitors to login with ?next=", async () => {
    mockApi({});
    renderShell();
    await waitFor(() => expect(nav.replace).toHaveBeenCalledWith("/login?next=%2Fstudio"));
    expect(screen.queryByText("studio content")).not.toBeInTheDocument();
  });

  it("lets an artist in and shows the navigation with the current page marked", async () => {
    loggedIn();
    mockApi({ [ME]: { body: ARTIST_ME } });
    renderShell();
    expect(await screen.findByText("studio content")).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "Studio" })).toHaveTextContent("Overview");
    expect(screen.getByRole("link", { name: "Overview" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Profile" })).not.toHaveAttribute("aria-current");
    expect(screen.getByRole("button", { name: "Sign out" })).toBeInTheDocument();
  });

  it("keeps a buyer out with a friendly message", async () => {
    loggedIn();
    mockApi({ [ME]: { body: BUYER_ME } });
    renderShell();
    expect(await screen.findByRole("heading", { name: /not an artist yet/i })).toBeInTheDocument();
    expect(screen.queryByText("studio content")).not.toBeInTheDocument();
    expect(nav.replace).not.toHaveBeenCalled();
  });

  it("tells a pending applicant their application is under review", async () => {
    loggedIn();
    mockApi({ [ME]: { body: { ...BUYER_ME, artist_status: "pending" } } });
    renderShell();
    expect(await screen.findByRole("heading", { name: /under review/i })).toBeInTheDocument();
  });

  it("shows an error when the account cannot be loaded", async () => {
    loggedIn();
    mockApi({ [ME]: { networkError: true } });
    renderShell();
    expect(await screen.findByRole("alert")).toHaveTextContent(/load your studio/i);
  });
});
