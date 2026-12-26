import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SignupForm } from "./SignupForm";
import { mockApi, resetSession } from "@/test/api-mock";

const nav = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: nav.push, replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams("email=new%40example.com"),
}));

const REGISTER = "POST /api/v1/auth/register";

afterEach(resetSession);

async function submit(password) {
  const user = userEvent.setup();
  render(<SignupForm />);
  await user.type(screen.getByLabelText("Name"), "New Person");
  await user.type(screen.getByLabelText("Password"), password);
  await user.click(screen.getByRole("button", { name: "Sign up" }));
}

describe("signup password rule", () => {
  it("states the 8 character minimum and nothing about character classes", () => {
    render(<SignupForm />);
    expect(screen.getByText("Password must be at least 8 characters.")).toBeInTheDocument();
    expect(screen.queryByText(/uppercase/i)).not.toBeInTheDocument();
  });

  it("refuses 7 characters without calling the API", async () => {
    const api = mockApi({});
    await submit("seven77");
    expect(screen.getByRole("alert")).toHaveTextContent("at least 8 characters");
    expect(api.fn).not.toHaveBeenCalled();
  });

  it("accepts a plain 8 character password", async () => {
    const api = mockApi({ [REGISTER]: { status: 201, body: { access_token: "t", user: { id: "u" } } } });
    await submit("lowercas");
    await waitFor(() => expect(nav.push).toHaveBeenCalled());
    expect(api.calls(REGISTER)[0].body.password).toBe("lowercas");
  });

  it("shows the server's 422 string", async () => {
    mockApi({ [REGISTER]: { status: 422, body: { detail: "Password must not be empty" } } });
    await submit("        ");
    expect(await screen.findByRole("alert")).toHaveTextContent("Password must not be empty");
  });
});

describe("back to logging in", () => {
  it("goes to the login page, not the landing page", () => {
    render(<SignupForm />);
    expect(screen.getByRole("link", { name: "Log in." })).toHaveAttribute("href", "/login");
  });
});
