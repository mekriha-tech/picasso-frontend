import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import FaqPage, { metadata } from "./page";
import { PROTECTION_FAQ } from "@/lib/faq";

afterEach(() => vi.unstubAllEnvs());

describe("/faq", () => {
  it("answers the six artist questions, each openable, honestly", () => {
    render(<FaqPage />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Questions and answers");
    expect(screen.getByRole("heading", { name: "Is my artwork safe on Canvico?" })).toBeInTheDocument();
    expect(PROTECTION_FAQ).toHaveLength(6);
    for (const { q } of PROTECTION_FAQ) expect(screen.getByText(q).closest("details")).toBeInTheDocument();
    expect(screen.getByText(/no website can/i)).toBeInTheDocument();
    expect(screen.getByText(/cannot promise the result/)).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/100%|guarantee/i);
  });

  it("links to the copyright page and the terms", () => {
    render(<FaqPage />);
    expect(screen.getByRole("link", { name: "Copyright" })).toHaveAttribute("href", "/copyright");
    expect(screen.getByRole("link", { name: "Terms" })).toHaveAttribute("href", "/terms");
  });

  it("takes the contact address only from NEXT_PUBLIC_CONTACT_EMAIL", () => {
    vi.stubEnv("NEXT_PUBLIC_CONTACT_EMAIL", "contact@example.test");
    const { unmount } = render(<FaqPage />);
    expect(screen.getByRole("link", { name: "contact@example.test" })).toHaveAttribute("href", "mailto:contact@example.test");
    unmount();
    vi.stubEnv("NEXT_PUBLIC_CONTACT_EMAIL", "");
    const { container } = render(<FaqPage />);
    expect(container.querySelector('a[href^="mailto:"]')).toBeNull();
  });

  it("is indexable and has its own address", () => {
    expect(metadata.alternates.canonical).toBe("/faq");
    expect(metadata.robots).toBeUndefined();
  });
});
