import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Fails when a component renders a picture without the no-save measures of src/lib/protect.js.
// Artwork pictures go through ArtImage, which has them; a raw <img> must apply them itself.

function sources(dir = "src") {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sources(path);
    return /\.js$/.test(name) && !/\.test\./.test(name) ? [path.replaceAll("\\", "/")] : [];
  });
}
const text = (file) => readFileSync(file, "utf8");

// Site assets that are not artwork (logo, login and signup artwork, VR room photos).
const NEXT_IMAGE_OK = ["src/app/login/page.js", "src/components/Logo.js", "src/components/SignupForm.js", "src/components/home/GalleryWall.js"];

describe("every picture is protected from casual saving", () => {
  it("each raw <img> applies protectProps and PROTECT_CLASS", () => {
    const bad = sources().filter((f) => /<img\b/.test(text(f)) && !(text(f).includes("protectProps") && text(f).includes("PROTECT_CLASS")));
    expect(bad).toEqual([]);
  });

  it("each CSS background picture applies PROTECT_CLASS (the zoom pane)", () => {
    const bad = sources().filter((f) => /backgroundImage/.test(text(f)) && !text(f).includes("PROTECT_CLASS"));
    expect(bad).toEqual([]);
  });

  it("next/image is only used for site assets, so a new use is a conscious choice", () => {
    const used = sources().filter((f) => /from "next\/image"/.test(text(f)));
    expect(used.sort()).toEqual([...NEXT_IMAGE_OK].sort());
  });

  it("the page-wide guard is mounted in the root layout", () => {
    expect(text("src/app/layout.js")).toContain("<ImageGuard />");
  });
});
