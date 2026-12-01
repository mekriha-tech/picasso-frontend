// Studio sections, in order. `ready: false` renders a disabled "soon" entry.
export const STUDIO_NAV = [
  { href: "/studio", label: "Overview", exact: true, ready: true },
  { href: "/studio/profile", label: "Profile", ready: true },
  // TODO(#26): My Artworks. Slot reserved so the shell does not change when it lands.
  { href: "/studio/artworks", label: "Artworks", ready: false },
];
