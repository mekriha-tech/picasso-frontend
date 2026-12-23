import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import ArtImage from "./ArtImage";

describe("ArtImage protection", () => {
  it("cannot be dragged, saved by right-click or selected, and keeps its alt text", () => {
    render(<ArtImage src="https://x.test/a.jpg" alt="Sky" className="w-full" />);
    const img = screen.getByAltText("Sky");
    expect(img).toHaveAttribute("draggable", "false");
    expect(img.className).toContain("select-none");
    expect(img.className).toContain("w-full");
    expect(fireEvent.contextMenu(img)).toBe(false); // false = default prevented
  });
});
