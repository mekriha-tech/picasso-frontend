// Deterrents against casually saving artwork images: no right-click menu, no dragging the picture
// out, no long-press "save image" on phones, no text-style selection. These only stop the casual
// copy: a determined person can still take a screenshot or read the network requests, and the page
// can still be read by screen readers (alt text stays) and used with the keyboard.
export const PROTECT_CLASS = "select-none [-webkit-touch-callout:none]";
export const protectProps = {
  draggable: false,
  onContextMenu: (e) => e.preventDefault(),
};
