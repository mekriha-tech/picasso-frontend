import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import NotificationsPage from "./page";
import { BUYER_ME, loggedIn, mockApi, resetSession } from "@/test/api-mock";

const nav = vi.hoisted(() => ({ router: { push: vi.fn(), replace: vi.fn() } }));
vi.mock("next/navigation", () => ({ useRouter: () => nav.router }));

const note = (id, extra) => ({ id, kind: "order", title: `Note ${id}`, body: "Body", link_url: "/orders/o1", read_at: null, created_at: "2026-12-12T10:00:00Z", ...extra });
const api = (items, unread = items.length) => {
  loggedIn();
  return mockApi({
    "GET /api/v1/auth/me": { body: BUYER_ME },
    "GET /api/v1/me/notifications": { body: { items, next_cursor: null, unread_count: unread } },
    "POST /api/v1/me/notifications/read": { status: 204 },
  });
};

afterEach(() => {
  resetSession();
  nav.router.push.mockClear();
  nav.router.replace.mockClear();
});

describe("notifications page", () => {
  it("marks the clicked one read and follows its link", async () => {
    const calls = api([note("1"), note("2")]);
    const user = userEvent.setup();
    render(<NotificationsPage />);
    await user.click(await screen.findByRole("button", { name: /Note 1/ }));
    expect(calls.calls("POST /api/v1/me/notifications/read")[0].body).toEqual({ ids: ["1"] });
    expect(nav.router.push).toHaveBeenCalledWith("/orders/o1");
  });

  it("never follows a link to another site", async () => {
    api([note("1", { link_url: "https://evil.example" }), note("2", { link_url: "//evil.example" })]);
    const user = userEvent.setup();
    render(<NotificationsPage />);
    await user.click(await screen.findByRole("button", { name: /Note 1/ }));
    await user.click(screen.getByRole("button", { name: /Note 2/ }));
    expect(nav.router.push).not.toHaveBeenCalled();
  });

  it("marks all as read with no ids", async () => {
    const calls = api([note("1"), note("2")]);
    const user = userEvent.setup();
    render(<NotificationsPage />);
    await user.click(await screen.findByRole("button", { name: "Mark all as read" }));
    expect(calls.calls("POST /api/v1/me/notifications/read")[0].body).toEqual({});
    await waitFor(() => expect(screen.queryByRole("button", { name: "Mark all as read" })).not.toBeInTheDocument());
    expect(screen.queryByText("(unread)")).not.toBeInTheDocument();
  });

  it("says when there is nothing", async () => {
    api([]);
    render(<NotificationsPage />);
    expect(await screen.findByText("You have no notifications yet.")).toBeInTheDocument();
  });

  it("sends a signed-out visitor to log in and back", async () => {
    mockApi({});
    render(<NotificationsPage />);
    await waitFor(() => expect(nav.router.replace).toHaveBeenCalledWith("/login?next=%2Fnotifications"));
  });
});
