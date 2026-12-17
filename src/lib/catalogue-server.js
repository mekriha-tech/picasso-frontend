import { API_BASE_URL } from "./auth-api";

// Server-side fetches for the public landing page. These carry no token, so they always get
// the logged-out teaser - which is exactly what that page shows. Cached briefly so the page is
// fast and the backend is not hit on every visit.
async function fetchPublic(path, revalidateSeconds = 60) {
  try {
    const res = await fetch(`${API_BASE_URL}${path}`, { next: { revalidate: revalidateSeconds } });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

// Any piece can be null if the API is unreachable; the page renders its empty states then.
export async function getLandingData() {
  const [featured, artworks, artists, masters, emerging, galleries] = await Promise.all([
    fetchPublic("/api/v1/artworks/featured"),
    fetchPublic("/api/v1/artworks?limit=12"),
    fetchPublic("/api/v1/artists?limit=6"),
    fetchPublic("/api/v1/artworks?tier=master&limit=6"),
    fetchPublic("/api/v1/artworks?tier=emerging&limit=6"),
    fetchPublic("/api/v1/exhibitions"),
  ]);
  // The guest sample is newest-first across tiers, so each tier is asked for separately.
  return { featured, artworks, artists, masters, emerging, galleries };
}

// One public record for a server-rendered page. A logged-out request only sees the teaser set, so
// a work outside it comes back 401: that is "login", not "missing". Nothing here carries a token,
// so nothing private can end up in the HTML.
//   { state: "ok", data } | { state: "login" } | { state: "notfound" } | { state: "error" }
async function fetchRecord(path) {
  try {
    const res = await fetch(`${API_BASE_URL}${path}`, { next: { revalidate: 60 } });
    if (res.ok) return { state: "ok", data: await res.json() };
    if (res.status === 404) return { state: "notfound" };
    if (res.status === 401) return { state: "login" };
    return { state: "error" };
  } catch {
    return { state: "error" };
  }
}

export const getPublicArtwork = (slug) => fetchRecord(`/api/v1/artworks/${encodeURIComponent(slug)}`);
export const getPublicArtist = (slug) => fetchRecord(`/api/v1/artists/${encodeURIComponent(slug)}`);

// What the sitemap can list for an anonymous caller: the teaser set only (12 newest works plus the
// featured ones, and 12 artists). The full list needs a backend feed; see the SEO PR.
export async function getSitemapData() {
  const [artworks, featured, artists] = await Promise.all([
    fetchPublic("/api/v1/artworks?limit=12", 3600),
    fetchPublic("/api/v1/artworks/featured", 3600),
    fetchPublic("/api/v1/artists?limit=12", 3600),
  ]);
  const works = new Map();
  for (const w of [
    ...(artworks?.items ?? []),
    ...Object.values(featured ?? {}).flat(),
  ]) {
    if (w?.slug) works.set(w.slug, w);
  }
  return { artworks: [...works.values()], artists: artists?.items ?? [] };
}

// The gallery page as a guest sees it: the list, and the first (open) gallery. Empty when there
// are no galleries yet or the API cannot be reached; the page then shows its built-in gallery.
export async function getPublicGallery() {
  const list = await fetchPublic("/api/v1/exhibitions");
  const items = list?.items ?? [];
  const detail = items[0] ? await fetchPublic(`/api/v1/exhibitions/${encodeURIComponent(items[0].slug)}`) : null;
  return { items, detail };
}
