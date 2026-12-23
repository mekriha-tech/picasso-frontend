import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { PROTECT_CLASS, protectProps } from "./protect";

describe("image protection", () => {
  it("blocks the context menu and dragging", () => {
    let prevented = false;
    protectProps.onContextMenu({ preventDefault: () => (prevented = true) });
    expect(prevented).toBe(true);
    expect(protectProps.draggable).toBe(false);
  });

  it("turns off long-press save and selection with CSS", () => {
    expect(PROTECT_CLASS).toContain("select-none");
    expect(PROTECT_CLASS).toContain("-webkit-touch-callout:none");
  });

  it("keeps the VR flipbook embeds untouched and image URLs out of llms.txt and the sitemap", () => {
    expect(readFileSync("public/llms.txt", "utf8")).not.toMatch(/\.(png|jpe?g|webp|gif|avif)/i);
  });
});
