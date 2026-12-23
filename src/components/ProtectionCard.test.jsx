import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import ProtectionCard from "./ProtectionCard";

const HEADING = { name: "Your work is protected" };

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

describe("ProtectionCard", () => {
  it("links to the FAQ and has no dismiss button by default", () => {
    render(<ProtectionCard />);
    expect(screen.getByRole("heading", HEADING)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Read the FAQ" })).toHaveAttribute("href", "/faq");
    expect(screen.queryByRole("button", { name: "Dismiss" })).not.toBeInTheDocument();
  });

  it("when dismissible, closes and stays closed in this browser", async () => {
    const user = userEvent.setup();
    const first = render(<ProtectionCard dismissible />);
    await user.click(screen.getByRole("button", { name: "Dismiss" }));
    expect(screen.queryByRole("heading", HEADING)).not.toBeInTheDocument();
    first.unmount();
    render(<ProtectionCard dismissible />);
    expect(screen.queryByRole("heading", HEADING)).not.toBeInTheDocument();
  });

  it("still works when the browser store is blocked", async () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    const user = userEvent.setup();
    render(<ProtectionCard dismissible />);
    await user.click(screen.getByRole("button", { name: "Dismiss" }));
    expect(screen.queryByRole("heading", HEADING)).not.toBeInTheDocument();
  });
});
