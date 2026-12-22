import { getSitemapData } from "@/lib/catalogue-server";
import { absoluteUrl } from "@/lib/site";

export const revalidate = 3600;

const STATIC_PAGES = ["/", "/gallery", "/artists", "/privacy", "/terms", "/refunds", "/shipping", "/contact", "/copyright", "/faq"];

// lastModified is left out on purpose: the public API does not return an updated-at time, and a
// made-up date is worse than none. Artworks and artists are only what a logged-out visitor can
// see (the 12 newest works and the featured ones, 12 artists); see the SEO PR for the backend feed
// that would list everything.
export default async function sitemap() {
  const { artworks, artists } = await getSitemapData();
  const urls = [
    ...STATIC_PAGES,
    ...artists.filter((a) => a.slug).map((a) => `/artists/${encodeURIComponent(a.slug)}`),
    ...artworks.map((w) => `/artworks/${encodeURIComponent(w.slug)}`),
  ];
  return [...new Set(urls)].map((path) => ({ url: absoluteUrl(path) }));
}
