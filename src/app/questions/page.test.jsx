import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import QuestionsPage from "./page";
import { BUYER_ME, loggedIn, mockApi, resetSession } from "@/test/api-mock";

const nav = vi.hoisted(() => ({ router: { push: vi.fn(), replace: vi.fn() } }));
vi.mock("next/navigation", () => ({ useRouter: () => nav.router }));

const answered = { id: "q0", message: "Do you ship to Pune?", artwork: null, status: "answered", answer: "Yes, we do.", created_at: "2026-12-01T10:00:00Z" };
const api = (post, extra = {}) => {
  loggedIn();
  return mockApi({
    "GET /api/v1/auth/me": { body: BUYER_ME },
    "GET /api/v1/me/notifications": { body: { items: [], next_cursor: null, unread_count: 0 } },
    "GET /api/v1/me/questions": { body: { items: [answered], next_cursor: null } },
    "POST /api/v1/me/questions": post,
    ...extra,
  });
};

afterEach(() => {
  resetSession();
  nav.router.replace.mockClear();
  window.history.replaceState(null, "", "/");
});

describe("ask a question", () => {
  it("shows past questions with replies and sends a new one", async () => {
    const calls = api({ status: 201, body: { id: "q1", message: "Is it framed?", artwork: null, status: "open", answer: null } });
    const user = userEvent.setup();
    render(<QuestionsPage />);
    expect(await screen.findByText("Yes, we do.")).toBeInTheDocument();
    await user.type(screen.getByLabelText("Your question"), "Is it framed?");
    await user.click(screen.getByRole("button", { name: "Send question" }));
    expect(await screen.findByText("Your question has been sent.")).toBeInTheDocument();
    expect(calls.calls("POST /api/v1/me/questions")[0].body).toEqual({ message: "Is it framed?" });
    expect(screen.getByText("Waiting for a reply", { exact: false })).toBeInTheDocument();
  });

  it("sends the artwork id when asked from an artwork", async () => {
    window.history.replaceState(null, "", "/questions?artwork=blue");
    const calls = api({ status: 201, body: { id: "q1", message: "Hi", status: "open" } }, {
      "GET /api/v1/artworks/blue": { body: { id: "w-1", slug: "blue", title: "Blue" } },
    });
    const user = userEvent.setup();
    render(<QuestionsPage />);
    await screen.findByText("Blue");
    await user.type(screen.getByLabelText("Your question"), "Hi");
    await user.click(screen.getByRole("button", { name: "Send question" }));
    await screen.findByText("Your question has been sent.");
    expect(calls.calls("POST /api/v1/me/questions")[0].body).toEqual({ message: "Hi", artwork_id: "w-1" });
  });

  it("starts an overseas shipping enquiry with the artwork and country filled in", async () => {
    window.history.replaceState(null, "", "/questions?artwork=blue&ship=GB");
    api({ status: 201, body: {} }, { "GET /api/v1/artworks/blue": { body: { id: "w-1", slug: "blue", title: "Blue" } } });
    render(<QuestionsPage />);
    await waitFor(() => expect(screen.getByLabelText("Your question").value).toMatch(/Country: United Kingdom$/));
    expect(await screen.findByText("Blue")).toBeInTheDocument();
  });

  it("explains the five-open-questions limit and keeps the text", async () => {
    api({ status: 409, body: { detail: "Too many open questions" } });
    const user = userEvent.setup();
    render(<QuestionsPage />);
    await screen.findByText("Yes, we do.");
    await user.type(screen.getByLabelText("Your question"), "One more");
    await user.click(screen.getByRole("button", { name: "Send question" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("5 questions waiting");
    expect(screen.getByLabelText("Your question")).toHaveValue("One more");
  });

  it("sends a signed-out visitor to log in and back to the same artwork", async () => {
    window.history.replaceState(null, "", "/questions?artwork=blue");
    mockApi({});
    render(<QuestionsPage />);
    await waitFor(() => expect(nav.router.replace).toHaveBeenCalledWith("/login?next=%2Fquestions%3Fartwork%3Dblue"));
  });
});
