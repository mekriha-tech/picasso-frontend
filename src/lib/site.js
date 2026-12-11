// The public address of the site, used for canonical links, share images, the sitemap and
// structured data. Set SITE_URL to override it (preview deploys, staging); Railway's own address
// is only a fallback for builds that have no SITE_URL. Production builds default to the real domain.
export const SITE_NAME = "Canvico";
export const SITE_TAGLINE = "Original art, shown online and in a virtual gallery.";
export const SITE_DESCRIPTION =
  "Canvico is an online gallery of original art and the artists who make it. Browse paintings, meet the artists and see their original work in a virtual gallery.";

function resolveSiteUrl() {
  const fromEnv =
    process.env.SITE_URL || (process.env.RAILWAY_PUBLIC_DOMAIN ? `https://${process.env.RAILWAY_PUBLIC_DOMAIN}` : "");
  const url = fromEnv || (process.env.NODE_ENV === "production" ? "https://canvico.com" : "http://localhost:3000");
  return url.replace(/\/+$/, "");
}

export const SITE_URL = resolveSiteUrl();

// "/artworks/x" -> "https://canvico.com/artworks/x". Absolute URLs (image CDN) pass through.
export function absoluteUrl(pathOrUrl) {
  if (!pathOrUrl) return null;
  try {
    return new URL(pathOrUrl, `${SITE_URL}/`).href;
  } catch {
    return null;
  }
}
