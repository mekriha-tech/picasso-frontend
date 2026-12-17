import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import GalleryChooser from "./GalleryChooser";

const open = (slug, title, locked = false) => ({ slug, title, locked });
const GUEST = [open("first", "Monsoon Light"), open("second", "Night Studies", true), open("third", "", true)];
const MEMBER = GUEST.map((g) => ({ ...g, locked: false }));

describe("GalleryChooser", () => {
  it.each([["none", []], ["one", [open("first", "Monsoon Light")]]])("is a plain link to the gallery with %s published", (_, galleries) => {
    render(<GalleryChooser galleries={galleries} />);
    expect(screen.getByRole("link", { name: "Enter the gallery" })).toHaveAttribute("href", "/gallery");
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("opens a list of galleries by title, in the given order, when there are several", async () => {
    const user = userEvent.setup();
    render(<GalleryChooser galleries={MEMBER} />);
    const button = screen.getByRole("button", { name: /Enter the gallery/ });
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
    await user.click(button);
    expect(button).toHaveAttribute("aria-expanded", "true");
    const links = within(screen.getByRole("list")).getAllByRole("link");
    expect(links.map((l) => l.textContent)).toEqual(["Monsoon Light", "Night Studies", "Gallery 3"]); // no title: "Gallery N"
    expect(links.map((l) => l.getAttribute("href"))).toEqual(["/gallery?g=first", "/gallery?g=second", "/gallery?g=third"]);
  });

  it("shows a guest the first gallery open and the others locked, leading to login and back", async () => {
    const user = userEvent.setup();
    render(<GalleryChooser galleries={GUEST} />);
    await user.click(screen.getByRole("button", { name: /Enter the gallery/ }));
    const list = screen.getByRole("list");
    expect(within(list).getByRole("link", { name: "Monsoon Light" })).toHaveAttribute("href", "/gallery?g=first");
    const locked = within(list).getByRole("link", { name: /Night Studies/ });
    expect(locked).toHaveTextContent("Log in to enter");
    expect(locked).toHaveAttribute("href", "/login?next=%2Fgallery%3Fg%3Dsecond");
    expect(within(list).getAllByText("Log in to enter")).toHaveLength(2);
  });

  it("closes on Escape, returning focus to the button, and on a click elsewhere", async () => {
    const user = userEvent.setup();
    render(<GalleryChooser galleries={MEMBER} />);
    const button = screen.getByRole("button", { name: /Enter the gallery/ });
    await user.click(button);
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
    expect(button).toHaveFocus();
    await user.click(button);
    await user.click(document.body);
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });

  it("works from the keyboard: Enter opens, Tab reaches the entries", async () => {
    const user = userEvent.setup();
    render(<GalleryChooser galleries={MEMBER} />);
    screen.getByRole("button", { name: /Enter the gallery/ }).focus();
    await user.keyboard("{Enter}");
    await user.tab();
    expect(screen.getByRole("link", { name: "Monsoon Light" })).toHaveFocus();
  });
});
