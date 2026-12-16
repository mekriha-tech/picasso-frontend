import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import MasterBadge from "@/components/MasterBadge";
import { isMaster, validTier } from "./tier";

describe("tier", () => {
  it("knows a Master from an artist or an artwork's artist block", () => {
    expect(isMaster({ tier: "master" })).toBe(true);
    expect(isMaster({ artist: { tier: "master" } })).toBe(true);
    expect(isMaster({ tier: "emerging" })).toBe(false);
    expect(isMaster({})).toBe(false);
    expect(isMaster(null)).toBe(false);
  });
  it("accepts only the two tiers from a URL", () => {
    expect(validTier("master")).toBe("master");
    expect(validTier("young")).toBe("");
    expect(validTier(null)).toBe("");
  });
  it("badges Masters only", () => {
    const { rerender, container } = render(<MasterBadge of={{ tier: "master" }} />);
    expect(screen.getByText("Master Artist")).toBeInTheDocument();
    rerender(<MasterBadge of={{ tier: "emerging" }} />);
    expect(container).toBeEmptyDOMElement();
  });
});
