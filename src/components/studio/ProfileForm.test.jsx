import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import ProfileForm from "./ProfileForm";
import { loggedIn, mockApi, resetSession } from "@/test/api-mock";

const PATCH = "PATCH /api/v1/me/artist-profile";
const PROFILE = {
  display_name: "Elena Frost",
  slug: "elena-frost",
  primary_medium: "Oil painting",
  years_practising: 12,
  statement: "I paint cold light.",
  website_url: "https://elena.example",
  instagram: "@elena",
  location: "Pune",
  avatar_url: null,
};

afterEach(resetSession);

describe("ProfileForm", () => {
  it("shows the current values in labelled fields", () => {
    render(<ProfileForm profile={PROFILE} />);
    expect(screen.getByLabelText(/Display name/)).toHaveValue("Elena Frost");
    expect(screen.getByLabelText(/Primary medium/)).toHaveValue("Oil painting");
    expect(screen.getByLabelText("Years practising")).toHaveValue("12");
    expect(screen.getByLabelText("Artist statement")).toHaveValue("I paint cold light.");
    expect(screen.getByLabelText("Location")).toHaveValue("Pune");
  });

  it("has no website or Instagram inputs", () => {
    render(<ProfileForm profile={PROFILE} />);
    expect(screen.queryByLabelText(/website/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/instagram/i)).not.toBeInTheDocument();
  });

  it("saves edits, sending numbers as numbers and blanks as null", async () => {
    loggedIn();
    const api = mockApi({ [PATCH]: (req) => ({ body: { ...PROFILE, ...req.body } }) });
    const onSaved = vi.fn();
    const user = userEvent.setup();
    render(<ProfileForm profile={PROFILE} onSaved={onSaved} />);
    await user.clear(screen.getByLabelText(/Primary medium/));
    await user.type(screen.getByLabelText(/Primary medium/), "Gouache");
    await user.clear(screen.getByLabelText("Location"));
    await user.click(screen.getByRole("button", { name: "Save profile" }));

    expect(await screen.findByRole("status")).toHaveTextContent("Saved.");
    expect(api.calls(PATCH)[0].body).toEqual({
      display_name: "Elena Frost",
      primary_medium: "Gouache",
      years_practising: 12,
      statement: "I paint cold light.",
      location: null,
    });
    expect(onSaved).toHaveBeenCalled();
  });

  it("validates required and numeric fields before calling the API", async () => {
    const api = mockApi({});
    const user = userEvent.setup();
    render(<ProfileForm profile={PROFILE} />);
    await user.clear(screen.getByLabelText(/Display name/));
    await user.clear(screen.getByLabelText("Years practising"));
    await user.type(screen.getByLabelText("Years practising"), "ten");
    await user.click(screen.getByRole("button", { name: "Save profile" }));
    expect(screen.getByLabelText(/Display name/)).toHaveAccessibleDescription(/Tell us your display name/);
    expect(screen.getByLabelText("Years practising")).toHaveAccessibleDescription(/whole number/);
    expect(api.fn).not.toHaveBeenCalled();
  });

  it("puts field-keyed 422 errors on their fields, verbatim", async () => {
    loggedIn();
    mockApi({
      [PATCH]: {
        status: 422,
        body: { detail: { location: ["Keep the location short."], statement: ["Keep it under 2000 characters."] } },
      },
    });
    const user = userEvent.setup();
    render(<ProfileForm profile={PROFILE} />);
    await user.click(screen.getByRole("button", { name: "Save profile" }));
    await waitFor(() =>
      expect(screen.getByLabelText("Location")).toHaveAccessibleDescription(/Keep the location short\./),
    );
    expect(screen.getByLabelText("Artist statement")).toHaveAccessibleDescription(/under 2000/);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("handles the FastAPI validation array", async () => {
    loggedIn();
    mockApi({
      [PATCH]: { status: 422, body: { detail: [{ loc: ["body", "years_practising"], msg: "Input should be at most 100" }] } },
    });
    const user = userEvent.setup();
    render(<ProfileForm profile={PROFILE} />);
    await user.click(screen.getByRole("button", { name: "Save profile" }));
    await waitFor(() => expect(screen.getByLabelText("Years practising")).toHaveAccessibleDescription(/at most 100/));
  });

  it("shows string errors and network failures above the button and keeps the edits", async () => {
    loggedIn();
    const api = mockApi({ [PATCH]: { status: 403, body: { detail: "Artist access required" } } });
    const user = userEvent.setup();
    render(<ProfileForm profile={PROFILE} />);
    await user.type(screen.getByLabelText("Location"), " City");
    await user.click(screen.getByRole("button", { name: "Save profile" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Artist access required");

    api.set(PATCH, { networkError: true });
    await user.click(screen.getByRole("button", { name: "Save profile" }));
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Network error"));
    expect(screen.getByLabelText("Location")).toHaveValue("Pune City");
  });
});
