import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import NotificationBell, { POLL_MS } from "./NotificationBell";
import { NOTIFICATIONS_CHANGED } from "@/lib/notifications-api";
import { loggedIn, mockApi, resetSession } from "@/test/api-mock";

const count = (n) => ({ body: { items: [], next_cursor: null, unread_count: n } });

afterEach(() => {
  resetSession();
  vi.useRealTimers();
});

describe("notification bell", () => {
  it("shows the unread count and re-reads on change and once a minute", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    loggedIn();
    mockApi({ "GET /api/v1/me/notifications": [count(3), count(1), count(0)] });
    render(<NotificationBell />);
    expect(await screen.findByRole("link", { name: "Notifications, 3 unread" })).toHaveAttribute("href", "/notifications");
    await act(async () => window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED)));
    expect(await screen.findByRole("link", { name: "Notifications, 1 unread" })).toBeInTheDocument();
    await act(async () => vi.advanceTimersByTimeAsync(POLL_MS));
    expect(await screen.findByRole("link", { name: "Notifications" })).toBeInTheDocument();
  });

  it("stays a plain bell when the count cannot be read", async () => {
    loggedIn();
    mockApi({ "GET /api/v1/me/notifications": { status: 404, body: { detail: "Not Found" } } });
    render(<NotificationBell />);
    expect(await screen.findByRole("link", { name: "Notifications" })).toBeInTheDocument();
  });
});
