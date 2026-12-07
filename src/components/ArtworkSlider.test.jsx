import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import ArtworkSlider, { ADVANCE_MS } from "./ArtworkSlider";

const work = (n) => ({ id: `w-${n}`, slug: `work-${n}`, title: `Work ${n}`, primary_image_url: `https://cdn.example/${n}.webp` });
const WORKS = [1, 2, 3, 4, 5].map(work);

const reducedMotion = (matches) =>
  vi.stubGlobal("matchMedia", () => ({ matches, addEventListener() {}, removeEventListener() {} }));

const slider = (works = WORKS) => render(<ArtworkSlider works={works} label="Paintings by E" />);
const tick = () => act(() => vi.advanceTimersByTime(ADVANCE_MS));
const images = () => document.querySelectorAll("img");

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("ArtworkSlider", () => {
  it("shows the painting whole, titled and linked, loading only it and its neighbours", () => {
    slider();
    expect(screen.getByText("Work 1", { selector: "a" })).toHaveAttribute("href", "/artworks/work-1");
    expect([...images()].map((i) => i.alt).sort()).toEqual(["Work 1", "Work 2", "Work 5"]);
    expect(images()[0]).toHaveClass("object-contain");
    expect(images()[0]).toHaveAttribute("loading", "lazy");
  });

  it("moves with the buttons and arrow keys, wrapping around", async () => {
    reducedMotion(true);
    const user = userEvent.setup();
    slider();
    await user.click(screen.getByRole("button", { name: "Previous painting" }));
    expect(screen.getByText("5 of 5", { exact: false })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Next painting" }));
    await user.keyboard("{ArrowRight}");
    expect(screen.getByText("2 of 5", { exact: false })).toBeInTheDocument();
    await user.keyboard("{ArrowLeft}");
    expect(screen.getByText("1 of 5", { exact: false })).toBeInTheDocument();
  });

  it("moves on a touch swipe without following the link", () => {
    reducedMotion(true);
    slider();
    const area = screen.getByTestId("slides");
    fireEvent.pointerDown(area, { pointerType: "touch", clientX: 200 });
    fireEvent.pointerUp(area, { pointerType: "touch", clientX: 80 });
    expect(screen.getByText("2 of 5", { exact: false })).toBeInTheDocument();
    expect(fireEvent.click(area)).toBe(false); // default prevented
  });

  it("advances by itself, and stops on hover, focus and Pause", () => {
    vi.useFakeTimers();
    reducedMotion(false);
    slider();
    const region = screen.getByRole("region", { name: "Paintings by E" });
    const shows = (n) => expect(screen.getByText(`${n} of 5`, { exact: false })).toBeInTheDocument();

    tick();
    shows(2);

    fireEvent.pointerEnter(region, { pointerType: "mouse" });
    tick();
    shows(2);
    fireEvent.pointerLeave(region);
    tick();
    shows(3);

    const next = screen.getByRole("button", { name: "Next painting" });
    act(() => next.focus());
    tick();
    shows(3);
    act(() => next.blur());
    tick();
    shows(4);

    const pause = screen.getByRole("button", { name: "Pause slideshow" });
    fireEvent.click(pause);
    tick();
    shows(4);
    expect(screen.getByRole("button", { name: "Play slideshow" })).toBeInTheDocument();
  });

  it("does not move for people who prefer reduced motion", () => {
    vi.useFakeTimers();
    reducedMotion(true);
    slider();
    tick();
    expect(screen.getByText("1 of 5", { exact: false })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /slideshow/ })).not.toBeInTheDocument();
  });

  it("has no controls or counter for a single painting", () => {
    slider([work(1)]);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(screen.queryByText(/ of 1/)).not.toBeInTheDocument();
  });
});
