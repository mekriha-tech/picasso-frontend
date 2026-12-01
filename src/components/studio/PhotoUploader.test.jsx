import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import PhotoUploader from "./PhotoUploader";
import { imageFile, loggedIn, mockUploads, resetSession } from "@/test/api-mock";

beforeEach(() => {
  URL.createObjectURL = vi.fn(() => "blob:preview");
  URL.revokeObjectURL = vi.fn();
  loggedIn();
});
afterEach(resetSession);

async function choose(user, file) {
  await user.upload(document.querySelector('input[type="file"]'), file);
}

describe("PhotoUploader", () => {
  it("shows initials when there is no photo and the current photo when there is", () => {
    const { rerender } = render(<PhotoUploader name="Elena Frost" avatarUrl={null} />);
    expect(screen.getByTestId("avatar-placeholder")).toHaveTextContent("EF");
    expect(screen.getByRole("button", { name: "Choose photo" })).toBeInTheDocument();
    rerender(<PhotoUploader name="Elena Frost" avatarUrl="https://cdn.example/a.webp" />);
    expect(screen.getByRole("img", { name: "Elena Frost" })).toHaveAttribute("src", "https://cdn.example/a.webp");
    expect(screen.getByRole("button", { name: "Replace photo" })).toBeInTheDocument();
  });

  it("previews, uploads with progress and reports the new photo", async () => {
    let release;
    const xhr = mockUploads(
      () =>
        new Promise((resolve) => {
          release = () => resolve({ status: 200, body: { avatar_url: "https://cdn.example/new.webp" }, progress: [0.5] });
        }),
    );
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<PhotoUploader name="Elena Frost" avatarUrl="https://cdn.example/a.webp" onChange={onChange} />);
    await choose(user, imageFile());
    expect(screen.getByRole("img", { name: "Elena Frost" })).toHaveAttribute("src", "blob:preview");

    await user.click(screen.getByRole("button", { name: "Upload photo" }));
    await waitFor(() => expect(screen.getByRole("progressbar")).toBeInTheDocument());
    release();
    await waitFor(() => expect(onChange).toHaveBeenCalledWith("https://cdn.example/new.webp"));
    expect(screen.getByRole("status")).toHaveTextContent("Photo updated.");
    expect(xhr.requests[0]).toMatchObject({ method: "PUT", url: "/api/v1/me/artist-profile/photo" });
    expect(xhr.requests[0].headers.Authorization).toBe("Bearer test-access-token");
    expect(xhr.requests[0].file.name).toBe("photo.jpg");
  });

  it("shows the API's own error copy and keeps the old photo", async () => {
    mockUploads(() => ({ status: 413, body: { detail: "Image is too large. The maximum size is 15 MB." } }));
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<PhotoUploader name="Elena Frost" avatarUrl="https://cdn.example/a.webp" onChange={onChange} />);
    await choose(user, imageFile());
    await user.click(screen.getByRole("button", { name: "Upload photo" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Image is too large. The maximum size is 15 MB.");
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Upload photo" })).toBeEnabled();
  });

  it("shows storage failures", async () => {
    mockUploads(() => ({ status: 503, body: { detail: "Image storage is not configured." } }));
    const user = userEvent.setup();
    render(<PhotoUploader name="Elena Frost" avatarUrl={null} />);
    await choose(user, imageFile());
    await user.click(screen.getByRole("button", { name: "Upload photo" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Image storage is not configured.");
  });

  it("shows network failures", async () => {
    mockUploads(() => ({ networkError: true }));
    const user = userEvent.setup();
    render(<PhotoUploader name="Elena Frost" avatarUrl={null} />);
    await choose(user, imageFile());
    await user.click(screen.getByRole("button", { name: "Upload photo" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Network error");
  });

  it("refuses an unsupported or oversized file before uploading", async () => {
    const xhr = mockUploads(() => ({ status: 200, body: {} }));
    const user = userEvent.setup({ applyAccept: false });
    render(<PhotoUploader name="Elena Frost" avatarUrl={null} />);
    await choose(user, imageFile("doc.pdf", "application/pdf"));
    expect(screen.getByRole("alert")).toHaveTextContent("not a JPEG, PNG or WebP");
    await choose(user, imageFile("big.jpg", "image/jpeg", 16 * 1024 * 1024));
    expect(screen.getByRole("alert")).toHaveTextContent("maximum size is 15 MB");
    expect(screen.queryByRole("button", { name: "Upload photo" })).not.toBeInTheDocument();
    expect(xhr.requests).toHaveLength(0);
  });

  it("can cancel a chosen photo", async () => {
    const user = userEvent.setup();
    render(<PhotoUploader name="Elena Frost" avatarUrl={null} />);
    await choose(user, imageFile());
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.getByRole("button", { name: "Choose photo" })).toBeInTheDocument();
  });
});
