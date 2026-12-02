import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import ChangePasswordForm from "./ChangePasswordForm";
import { getAccessToken } from "@/lib/auth-api";
import { ARTIST_ME, loggedIn, mockApi, resetSession } from "@/test/api-mock";

const CHANGE = "POST /api/v1/auth/password/change";
const ME = "GET /api/v1/auth/me";

afterEach(resetSession);

async function fill(user, { current = "Temp-Pass1", next = "Brand-New1", confirm = next } = {}) {
  await user.type(screen.getByLabelText("Current password"), current);
  await user.type(screen.getByLabelText("New password"), next);
  await user.type(screen.getByLabelText("Confirm new password"), confirm);
}

describe("ChangePasswordForm", () => {
  it("has labelled fields and the password rules", () => {
    loggedIn();
    render(<ChangePasswordForm />);
    expect(screen.getByLabelText("Current password")).toHaveAttribute("autocomplete", "current-password");
    expect(screen.getByLabelText("New password")).toHaveAttribute("autocomplete", "new-password");
    expect(screen.getByLabelText("Confirm new password")).toBeInTheDocument();
    expect(screen.getByText(/at least 8 characters/i)).toBeInTheDocument();
  });

  it("submits, stores the returned token and reports the refreshed user", async () => {
    loggedIn();
    const api = mockApi({
      [CHANGE]: { status: 200, body: { access_token: "fresh-token", user: { id: "u-1", must_change_password: false } } },
      [ME]: { status: 200, body: ARTIST_ME },
    });
    const onSuccess = vi.fn();
    const user = userEvent.setup();
    render(<ChangePasswordForm onSuccess={onSuccess} />);
    await fill(user);
    await user.click(screen.getByRole("button", { name: "Change password" }));

    await waitFor(() => expect(onSuccess).toHaveBeenCalledWith(ARTIST_ME));
    expect(api.calls(CHANGE)[0].body).toEqual({ current_password: "Temp-Pass1", new_password: "Brand-New1" });
    expect(getAccessToken()).toBe("fresh-token");
  });

  it("shows a wrong current password on that field (400)", async () => {
    loggedIn();
    mockApi({ [CHANGE]: { status: 400, body: { detail: "Current password is incorrect" } } });
    const user = userEvent.setup();
    render(<ChangePasswordForm />);
    await fill(user);
    await user.click(screen.getByRole("button", { name: "Change password" }));

    const field = await screen.findByLabelText("Current password");
    await waitFor(() => expect(field).toHaveAttribute("aria-invalid", "true"));
    expect(field).toHaveAccessibleDescription(/Current password is incorrect/);
    expect(field).toHaveFocus();
    expect(screen.getByLabelText("New password")).not.toHaveAttribute("aria-invalid");
  });

  it("shows policy errors keyed by field (422 object)", async () => {
    loggedIn();
    mockApi({ [CHANGE]: { status: 422, body: { detail: { new_password: ["Too common a password."] } } } });
    const user = userEvent.setup();
    render(<ChangePasswordForm />);
    await fill(user);
    await user.click(screen.getByRole("button", { name: "Change password" }));

    const field = screen.getByLabelText("New password");
    await waitFor(() => expect(field).toHaveAccessibleDescription(/Too common a password\./));
    expect(field).toHaveAttribute("aria-invalid", "true");
  });

  it("shows policy errors from FastAPI's validation array (422 list)", async () => {
    loggedIn();
    mockApi({
      [CHANGE]: {
        status: 422,
        body: { detail: [{ loc: ["body", "new_password"], msg: "Value error, Not allowed", type: "value_error" }] },
      },
    });
    const user = userEvent.setup();
    render(<ChangePasswordForm />);
    await fill(user);
    await user.click(screen.getByRole("button", { name: "Change password" }));
    await waitFor(() => expect(screen.getByLabelText("New password")).toHaveAccessibleDescription(/Not allowed/));
  });

  it("puts a plain-string 422 on the new password field", async () => {
    loggedIn();
    mockApi({ [CHANGE]: { status: 422, body: { detail: "New password must differ from the old one." } } });
    const user = userEvent.setup();
    render(<ChangePasswordForm />);
    await fill(user);
    await user.click(screen.getByRole("button", { name: "Change password" }));
    await waitFor(() =>
      expect(screen.getByLabelText("New password")).toHaveAccessibleDescription(/must differ/),
    );
  });

  it("shows a general error for a Google-only account (400 without field)", async () => {
    loggedIn();
    mockApi({ [CHANGE]: { status: 400, body: { detail: "This account signs in with Google and has no password." } } });
    const user = userEvent.setup();
    render(<ChangePasswordForm />);
    await fill(user);
    await user.click(screen.getByRole("button", { name: "Change password" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("signs in with Google");
  });

  it("shows a network failure and keeps what was typed", async () => {
    loggedIn();
    mockApi({ [CHANGE]: { networkError: true } });
    const user = userEvent.setup();
    render(<ChangePasswordForm />);
    await fill(user);
    await user.click(screen.getByRole("button", { name: "Change password" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Network error");
    expect(screen.getByLabelText("New password")).toHaveValue("Brand-New1");
    expect(screen.getByRole("button", { name: "Change password" })).toBeEnabled();
  });

  it("validates before calling the API", async () => {
    loggedIn();
    const api = mockApi({});
    const user = userEvent.setup();
    render(<ChangePasswordForm />);

    await user.click(screen.getByRole("button", { name: "Change password" }));
    expect(screen.getByLabelText("Current password")).toHaveAccessibleDescription(/Enter your current password/);

    await user.type(screen.getByLabelText("Current password"), "Temp-Pass1");
    await user.type(screen.getByLabelText("New password"), "short12");
    await user.click(screen.getByRole("button", { name: "Change password" }));
    expect(screen.getByLabelText("New password")).toHaveAttribute("aria-invalid", "true");

    await user.clear(screen.getByLabelText("New password"));
    await user.type(screen.getByLabelText("New password"), "Temp-Pass1");
    await user.click(screen.getByRole("button", { name: "Change password" }));
    expect(screen.getByLabelText("New password")).toHaveAccessibleDescription(/different from your current/);

    await user.clear(screen.getByLabelText("New password"));
    await user.type(screen.getByLabelText("New password"), "Brand-New1");
    await user.type(screen.getByLabelText("Confirm new password"), "Brand-New2");
    await user.click(screen.getByRole("button", { name: "Change password" }));
    expect(screen.getByLabelText("Confirm new password")).toHaveAccessibleDescription(/do not match/);

    expect(api.fn).not.toHaveBeenCalled();
  });

  it("accepts any 8 to 128 characters and rejects 129", async () => {
    loggedIn();
    const api = mockApi({
      [CHANGE]: { body: { access_token: "t", user: { id: "u-1" } } },
      [ME]: { body: ARTIST_ME },
    });
    const user = userEvent.setup();
    render(<ChangePasswordForm />);
    await fill(user, { next: "a".repeat(129) });
    await user.click(screen.getByRole("button", { name: "Change password" }));
    expect(screen.getByLabelText("New password")).toHaveAccessibleDescription(/at most 128/);
    expect(api.calls(CHANGE)).toHaveLength(0);

    for (const label of ["New password", "Confirm new password"]) {
      await user.clear(screen.getByLabelText(label));
      await user.type(screen.getByLabelText(label), "lowercase");
    }
    await user.click(screen.getByRole("button", { name: "Change password" }));
    await waitFor(() => expect(api.calls(CHANGE)).toHaveLength(1));
  });

  it("toggles password visibility with an accessible button", async () => {
    render(<ChangePasswordForm />);
    const user = userEvent.setup();
    const field = screen.getByLabelText("New password");
    expect(field).toHaveAttribute("type", "password");
    await user.click(screen.getByRole("button", { name: "Show new password" }));
    expect(field).toHaveAttribute("type", "text");
    expect(screen.getByRole("button", { name: "Hide new password" })).toHaveAttribute("aria-pressed", "true");
  });
});
