import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import PublishPanel from "./PublishPanel";
import { loggedIn, mockApi, resetSession } from "@/test/api-mock";

const draft = { id: "w-1", slug: "blue", title: "Blue", year: 2024, medium: "Oil", status: "draft", approved: false };
const SUBMIT = "POST /api/v1/studio/artworks/w-1/submit";
const BOX = /These works are my own/;

afterEach(resetSession);

describe("licence box on Submit for review", () => {
  it("is shown only while the licence is not accepted", () => {
    const { rerender } = render(<PublishPanel artwork={draft} imageCount={1} licenceAccepted={false} />);
    expect(screen.getByRole("checkbox", { name: BOX })).not.toBeChecked();
    rerender(<PublishPanel artwork={draft} imageCount={1} licenceAccepted />);
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    rerender(<PublishPanel artwork={draft} imageCount={1} />);
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
  });

  it("does not block the submit when unticked, and sends nothing extra", async () => {
    loggedIn();
    const api = mockApi({ [SUBMIT]: { body: { ...draft, status: "pending_review" } } });
    const onChanged = vi.fn();
    const user = userEvent.setup();
    render(<PublishPanel artwork={draft} imageCount={1} licenceAccepted={false} onChanged={onChanged} />);
    await user.click(screen.getByRole("button", { name: "Submit for review" }));
    await waitFor(() => expect(onChanged).toHaveBeenCalled());
    expect(api.calls(SUBMIT)[0].body ?? null).toBeNull();
  });

  it("sends licence_accepted: true when ticked, then reports it", async () => {
    loggedIn();
    const api = mockApi({ [SUBMIT]: { body: { ...draft, status: "pending_review" } } });
    const onLicenceAccepted = vi.fn();
    const user = userEvent.setup();
    render(<PublishPanel artwork={draft} imageCount={1} licenceAccepted={false} onLicenceAccepted={onLicenceAccepted} onChanged={() => {}} />);
    await user.click(screen.getByRole("checkbox", { name: BOX }));
    await user.click(screen.getByRole("button", { name: "Submit for review" }));
    await waitFor(() => expect(onLicenceAccepted).toHaveBeenCalled());
    expect(api.calls(SUBMIT)[0].body).toEqual({ licence_accepted: true });
  });

  it("shows the backend's licence message next to the box on a 422", async () => {
    loggedIn();
    mockApi({ [SUBMIT]: { status: 422, body: { detail: { licence_accepted: ["Please confirm the licence to submit."] } } } });
    const user = userEvent.setup();
    render(<PublishPanel artwork={draft} imageCount={1} licenceAccepted={false} />);
    await user.click(screen.getByRole("button", { name: "Submit for review" }));
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Please confirm the licence to submit.");
    expect(screen.getByRole("checkbox", { name: BOX })).toHaveAttribute("aria-invalid", "true");
  });
});
