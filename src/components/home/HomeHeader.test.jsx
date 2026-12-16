import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import HomeHeader from "./HomeHeader";

const view = (onSearch = vi.fn()) => {
  render(<HomeHeader user={null} onSearch={onSearch} onSignOut={vi.fn()} />);
  return onSearch;
};
const explore = () => screen.getByRole("button", { name: "Explore" });
// jsdom has no media queries: a "hidden" class on a control or around it is what removed it on phones.
const shownAtEveryWidth = (control) => {
  for (let el = control; el; el = el.parentElement) expect(el).not.toHaveClass("hidden");
};

describe("home header", () => {
  it("has one search box and one Explore button, there at every width", () => {
    view();
    shownAtEveryWidth(screen.getByRole("searchbox", { name: "Search artworks" }));
    shownAtEveryWidth(explore());
  });

  it("searches on Enter and then leaves the box, putting a phone keyboard away", async () => {
    const user = userEvent.setup();
    const onSearch = view();
    const box = screen.getByRole("searchbox");
    expect(box).toHaveAttribute("placeholder", "Search artworks by title");
    await user.type(box, "  dawn {Enter}");
    expect(onSearch).toHaveBeenCalledWith("dawn");
    expect(box).not.toHaveFocus();
  });

  it("lists the same Explore entries, with links only where there is a page", async () => {
    const user = userEvent.setup();
    view();
    expect(explore()).toHaveAttribute("aria-expanded", "false");
    await user.click(explore());
    const list = document.getElementById(explore().getAttribute("aria-controls"));
    expect(within(list).getAllByRole("listitem").map((li) => li.textContent)).toEqual([
      "Master Artists",
      "Emerging Artists",
      "All Artists",
      "Artworks · soon",
      "Upcoming Exhibition",
      "VR Gallery",
    ]);
    expect(within(list).getByRole("link", { name: "Master Artists" })).toHaveAttribute("href", "/artists?tier=master");
    expect(within(list).getByRole("link", { name: "Emerging Artists" })).toHaveAttribute("href", "/artists?tier=emerging");
    expect(within(list).getByRole("link", { name: "All Artists" })).toHaveAttribute("href", "/artists");
    expect(within(list).getByRole("link", { name: "Upcoming Exhibition" })).toHaveAttribute("href", "/gallery");
    expect(within(list).getByRole("link", { name: "VR Gallery" })).toHaveAttribute("href", "/gallery");
    expect(within(list).getAllByRole("link")).toHaveLength(5);
  });

  it("works from the keyboard: open, tab to the link, Escape back to the button", async () => {
    const user = userEvent.setup();
    view();
    explore().focus();
    await user.keyboard("{Enter}");
    await user.tab();
    expect(screen.getByRole("link", { name: "Master Artists" })).toHaveFocus();
    await user.tab();
    await user.tab();
    await user.tab();
    expect(screen.getByRole("link", { name: "Upcoming Exhibition" })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole("link", { name: "VR Gallery" })).toHaveFocus();
    await user.keyboard("{Escape}");
    expect(explore()).toHaveAttribute("aria-expanded", "false");
    expect(explore()).toHaveFocus();
  });

  it("closes Explore on a click elsewhere", async () => {
    const user = userEvent.setup();
    view();
    await user.click(explore());
    await user.click(document.body);
    expect(explore()).toHaveAttribute("aria-expanded", "false");
  });
});
