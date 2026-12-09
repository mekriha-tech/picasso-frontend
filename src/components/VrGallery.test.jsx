import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import VrGallery from "./VrGallery";

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1";
const DESKTOP = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130.0 Safari/537.36";

function browser(userAgent, fullscreenApi) {
  vi.spyOn(navigator, "userAgent", "get").mockReturnValue(userAgent);
  Object.defineProperty(document, "fullscreenEnabled", { value: fullscreenApi, configurable: true });
}
afterEach(() => {
  delete document.fullscreenEnabled;
  document.documentElement.style.overflow = "";
  document.body.style.overflow = "";
});

// Stands in for the rest of the page, which must be unreachable while the overlay is open.
const page = () =>
  render(
    <div>
      <header>site header</header>
      <main>
        <VrGallery />
      </main>
    </div>,
  );
const opener = () => screen.findByRole("button", { name: "Full screen" });
const frame = () => screen.getByTitle("Canvico VR Gallery");

describe("VR gallery full screen", () => {
  it("adds a Full screen button on an iPhone, where the viewer hides its own", async () => {
    browser(IPHONE, false);
    page();
    expect(await opener()).toBeInTheDocument();
    expect(screen.getByText(/or press Full screen/)).toBeInTheDocument();
  });

  it("adds none where the viewer has its own, and the caption points to that one", () => {
    browser(DESKTOP, true);
    page();
    expect(screen.queryByRole("button", { name: "Full screen" })).not.toBeInTheDocument();
    expect(screen.getByText(/or use its full screen button/)).toBeInTheDocument();
  });

  it("adds one where the browser has no Fullscreen API, whatever the device", async () => {
    browser(DESKTOP, undefined);
    page();
    expect(await opener()).toBeInTheDocument();
  });

  it("opens a full viewport dialog around the same iframe, with the page behind it locked", async () => {
    const user = userEvent.setup();
    browser(IPHONE, false);
    page();
    const before = frame();
    await user.click(await opener());

    const dialog = screen.getByRole("dialog", { name: "Canvico VR Gallery" });
    expect(dialog).toHaveClass("fixed", "h-dvh", "w-screen");
    expect(dialog).toContainElement(frame());
    expect(frame()).toBe(before); // not re-created, so the visitor keeps their place
    expect(screen.getByRole("button", { name: /Close/ })).toHaveFocus();
    expect(document.body.style.overflow).toBe("hidden");
    expect(document.documentElement.style.overflow).toBe("hidden");
    expect(screen.getByText("site header").closest("[inert]")).not.toBeNull();
    expect(dialog.closest("[inert]")).toBeNull();
  });

  it.each([
    ["the Close button", (user) => user.click(screen.getByRole("button", { name: /Close/ }))],
    ["Escape", (user) => user.keyboard("{Escape}")],
  ])("closes with %s, giving the page and the focus back", async (_, close) => {
    const user = userEvent.setup();
    browser(IPHONE, false);
    page();
    const before = frame();
    await user.click(await opener());
    await close(user);

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(frame()).toBe(before);
    expect(document.body.style.overflow).toBe("");
    expect(document.documentElement.style.overflow).toBe("");
    expect(document.querySelector("[inert]")).toBeNull();
    expect(await opener()).toHaveFocus();
  });
});
