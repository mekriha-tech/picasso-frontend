import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import CopyrightPage from "./page";

afterEach(() => vi.unstubAllEnvs());

describe("/copyright", () => {
  it("says artists keep copyright, images are for viewing and how to report", () => {
    vi.stubEnv("NEXT_PUBLIC_CONTACT_EMAIL", "contact@example.test");
    render(<CopyrightPage />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Copyright");
    expect(screen.getByText(/artists keep the copyright/i)).toBeInTheDocument();
    expect(screen.getByText(/train or feed an AI system/i)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Report a copyright problem" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "contact@example.test" })).toHaveAttribute("href", "mailto:contact@example.test");
  });

  it("has no email baked in when none is configured", () => {
    vi.stubEnv("NEXT_PUBLIC_CONTACT_EMAIL", "");
    const { container } = render(<CopyrightPage />);
    expect(container.querySelector('a[href^="mailto:"]')).toBeNull();
  });
});
