import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import ProtectionNotice, { PROTECTION_NOTICE } from "./ProtectionNotice";

describe("ProtectionNotice", () => {
  it("shows the heading, the five points and a link to /copyright", () => {
    render(<ProtectionNotice />);
    expect(screen.getByRole("heading", { name: "How we protect your work" })).toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(5);
    expect(screen.getByText(/Every new upload carries an invisible mark/)).toBeInTheDocument();
    expect(screen.getByText(/No website can stop someone taking a screenshot/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "More on copyright" })).toHaveAttribute("href", "/copyright");
    expect(PROTECTION_NOTICE.points).toHaveLength(5);
  });
});
