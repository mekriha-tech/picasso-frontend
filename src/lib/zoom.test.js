import { describe, expect, it } from "vitest";
import { isZoomed, panBy, resolveView, zoomAt, zoomLimits } from "./zoom";

const image = { width: 2400, height: 1600 };
const stage = { width: 600, height: 600 };

describe("zoomLimits", () => {
  it("fits the whole picture and allows 2x its pixels on a normal screen, 1x on a dense one", () => {
    expect(zoomLimits(image, stage, 1)).toMatchObject({ fit: 0.25, max: 2 });
    expect(zoomLimits(image, stage, 2)).toMatchObject({ fit: 0.25, max: 1 });
    expect(zoomLimits(image, stage, 3)).toMatchObject({ fit: 0.25, max: 1 });
  });

  it("does not enlarge a small picture when fitting", () => {
    expect(zoomLimits({ width: 300, height: 200 }, stage, 1)).toMatchObject({ fit: 1, max: 2 });
  });

  it("is null until both sizes are known", () => {
    expect(zoomLimits(null, stage)).toBeNull();
    expect(zoomLimits(image, { width: 0, height: 0 })).toBeNull();
  });
});

describe("zoom and pan", () => {
  const limits = zoomLimits(image, stage, 1);

  it("keeps the point under the cursor still", () => {
    const view = zoomAt(null, limits, 4, { x: 100, y: 50 });
    expect(view).toEqual({ scale: 1, x: -300, y: -150 });
  });

  it("clamps to the maximum and returns to fit (null) at the minimum", () => {
    expect(zoomAt(null, limits, 100).scale).toBe(2);
    expect(zoomAt(zoomAt(null, limits, 4), limits, 0.01)).toBeNull();
  });

  it("stops panning at the picture's edges, and not at all when fitted", () => {
    const view = zoomAt(null, limits, 4);
    expect(panBy(view, limits, 5000, -5000)).toEqual({ scale: 1, x: 900, y: -500 });
    expect(panBy(null, limits, 50, 50)).toBeNull();
    expect(isZoomed(null, limits)).toBe(false);
  });

  it("re-clamps a view after the stage grows", () => {
    const view = panBy(zoomAt(null, limits, 4), limits, 900, 0);
    expect(resolveView(view, zoomLimits(image, { width: 2400, height: 1600 }, 1))).toEqual({ scale: 1, x: 0, y: 0 });
  });
});

import { lensGeometry, paneSize } from "./zoom";

describe("lensGeometry", () => {
  const shown = { width: 600, height: 400 };

  it("centres the lens on the pointer and magnifies what is inside it", () => {
    const g = lensGeometry({ pointer: { x: 300, y: 200 }, image: shown, lens: 100, zoom: 3 });
    expect(g).toMatchObject({ size: 100, x: 250, y: 150 });
    expect(g.background).toEqual({ x: -750, y: -450, width: 1800, height: 1200 });
  });

  it("never leaves the picture's edges", () => {
    expect(lensGeometry({ pointer: { x: 0, y: 0 }, image: shown, lens: 100, zoom: 3 })).toMatchObject({ x: 0, y: 0 });
    const far = lensGeometry({ pointer: { x: 999, y: 999 }, image: shown, lens: 100, zoom: 3 });
    expect(far).toMatchObject({ x: 500, y: 300 });
    expect(far.background.x).toBe(-1500);
  });

  it("shrinks the lens for a small picture but keeps the pane the same size", () => {
    const g = lensGeometry({ pointer: { x: 50, y: 50 }, image: { width: 80, height: 80 }, lens: 100, zoom: 3 });
    expect(g.size).toBe(80);
    expect(g.background.width).toBeCloseTo(300); // 80 * (300 / 80): the 80px picture fills the 300px pane
  });
});

describe("paneSize", () => {
  it("is as big as the room allows, up to a limit", () => {
    expect(paneSize({ room: 700 })).toBe(480);
    expect(paneSize({ room: 300.7 })).toBe(300);
  });
  it("is 0 when there is too little room", () => {
    expect(paneSize({ room: 200 })).toBe(0);
  });
});
