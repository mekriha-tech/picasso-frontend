import { absoluteUrl, SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "./site";
import { unavailableLabel } from "./availability";
import { cardImage } from "./images";

// Pure builders for page metadata and schema.org structured data. They only use fields the API
// actually returns: no invented ratings, reviews, addresses or social profiles.

export const NOINDEX = { robots: { index: false, follow: false } };

// Description for snippets: collapse whitespace, cut at a word boundary, add an ellipsis.
export function trimText(text, max = 155) {
  const clean = String(text ?? "").replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const space = cut.lastIndexOf(" ");
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).replace(/[\s,.;:–-]+$/, "")}…`;
}

const artworkPath = (slug) => `/artworks/${encodeURIComponent(slug)}`;
const artistPath = (slug) => `/artists/${encodeURIComponent(slug)}`;

export function artworkSize(a) {
  return a.dimensions ?? (a.width_cm && a.height_cm ? `${a.width_cm} × ${a.height_cm} cm` : null);
}

// "Sky, oil on canvas, 2024, 60 × 80 cm by Elena Frost, original artwork on Canvico."
function artworkFallbackDescription(a) {
  const facts = [a.medium, a.year, artworkSize(a)].filter(Boolean).join(", ");
  return `${a.title} by ${a.artist?.display_name}${facts ? ` (${facts})` : ""}. Original artwork on ${SITE_NAME}.`;
}

export function pageMetadata({ title, description, path, image, extra }) {
  const images = image ? [{ url: image.url, alt: image.alt }] : undefined;
  return {
    title: title ? { absolute: title } : undefined,
    description,
    alternates: { canonical: path },
    openGraph: { title, description, url: path, siteName: SITE_NAME, type: "website", ...(images && { images }) },
    twitter: { card: images ? "summary_large_image" : "summary", title, description, ...(images && { images }) },
    ...extra,
  };
}

export function artworkMetadata(a) {
  const artist = a.artist?.display_name;
  const title = artist ? `${a.title} by ${artist} | ${SITE_NAME}` : `${a.title} | ${SITE_NAME}`;
  const description = trimText(a.description) || trimText(artworkFallbackDescription(a));
  const url = a.primary_image_url || cardImage(a);
  const primary = (a.images ?? []).find((img) => img.is_primary) ?? a.images?.[0];
  const image = absoluteUrl(url) ? { url: absoluteUrl(url), alt: primary?.alt_text || a.title } : null;
  const m = pageMetadata({ title, description, path: artworkPath(a.slug), image });
  m.openGraph.type = "article";
  return m;
}

export function artistMetadata(a) {
  const title = `${a.display_name}${a.primary_medium ? `, ${a.primary_medium}` : ""} | ${SITE_NAME}`;
  const description =
    trimText(a.statement) ||
    trimText(`${a.display_name}${a.primary_medium ? `, ${a.primary_medium}` : ""}. Original art by this artist on ${SITE_NAME}.`);
  const img = absoluteUrl(a.avatar_url || a.cover_image_url);
  const m = pageMetadata({
    title,
    description,
    path: artistPath(a.slug),
    image: img ? { url: img, alt: a.display_name } : null,
  });
  m.openGraph.type = "profile";
  return m;
}

// ---- Structured data (JSON-LD) ----------------------------------------------------------------

const ORG_ID = `${SITE_URL}/#organization`;

export function organizationJsonLd() {
  return { "@type": "Organization", "@id": ORG_ID, name: SITE_NAME, url: SITE_URL, logo: absoluteUrl("/icon.png") };
}

export function websiteJsonLd() {
  return {
    "@type": "WebSite",
    "@id": `${SITE_URL}/#website`,
    name: SITE_NAME,
    url: SITE_URL,
    description: SITE_DESCRIPTION,
    publisher: { "@id": ORG_ID },
    inLanguage: "en-IN",
  };
}

export function homeJsonLd() {
  return { "@context": "https://schema.org", "@graph": [organizationJsonLd(), websiteJsonLd()] };
}

export function breadcrumbJsonLd(trail) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: trail.map((t, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: t.name,
      item: absoluteUrl(t.path),
    })),
  };
}

const AVAILABILITY = {
  Sold: "https://schema.org/SoldOut",
  Reserved: "https://schema.org/OutOfStock", // held for a buyer; becomes available again if unpaid
};

function offerFor(a) {
  if (a.listing_type !== "sale") return null; // "display" works are not for sale: no Offer
  const unavailable = unavailableLabel(a);
  const raw = a.price ?? a.sold_price;
  const amount = raw === null || raw === undefined || raw === "" ? NaN : Number(raw);
  return {
    "@type": "Offer",
    url: absoluteUrl(artworkPath(a.slug)),
    priceCurrency: "INR",
    ...(Number.isFinite(amount) && { price: amount.toFixed(2) }),
    availability: AVAILABILITY[unavailable] ?? "https://schema.org/InStock",
  };
}

const cm = (v) => (Number(v) > 0 ? { "@type": "QuantitativeValue", value: Number(v), unitCode: "CMT" } : null);

export function artworkNode(a) {
  const images = (a.images ?? []).map((i) => absoluteUrl(i.url)).filter(Boolean);
  const image = images.length ? images : [absoluteUrl(a.primary_image_url)].filter(Boolean);
  const offer = offerFor(a);
  const node = {
    "@type": "VisualArtwork",
    "@id": `${absoluteUrl(artworkPath(a.slug))}#artwork`,
    name: a.title,
    url: absoluteUrl(artworkPath(a.slug)),
    ...(a.description && { description: trimText(a.description, 500) }),
    ...(image.length && { image }),
    ...(a.artist && {
      creator: { "@type": "Person", name: a.artist.display_name, url: absoluteUrl(artistPath(a.artist.slug)) },
    }),
    ...(a.year && { dateCreated: String(a.year) }),
    ...(a.medium && { artMedium: a.medium }),
    ...(a.category && { artform: a.category }),
    ...(cm(a.width_cm) && { width: cm(a.width_cm) }),
    ...(cm(a.height_cm) && { height: cm(a.height_cm) }),
    ...(offer && { offers: offer }),
  };
  return node;
}

export function artworkJsonLd(a) {
  return {
    "@context": "https://schema.org",
    "@graph": [
      artworkNode(a),
      breadcrumbJsonLd([
        { name: "Home", path: "/" },
        ...(a.artist ? [{ name: a.artist.display_name, path: artistPath(a.artist.slug) }] : []),
        { name: a.title, path: artworkPath(a.slug) },
      ]),
    ],
  };
}

// Only http(s) profile links the artist entered themselves.
function profileLinks(a) {
  const out = [];
  for (const v of [a.website_url, a.instagram && (/^https?:\/\//i.test(a.instagram) ? a.instagram : null)]) {
    try {
      const u = new URL(v);
      if (u.protocol === "https:" || u.protocol === "http:") out.push(u.href);
    } catch {}
  }
  return out;
}

export function artistJsonLd(a) {
  const url = absoluteUrl(artistPath(a.slug));
  const works = (a.works ?? []).filter((w) => w.slug && w.title);
  const sameAs = profileLinks(a);
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Person",
        "@id": `${url}#artist`,
        name: a.display_name,
        url,
        ...(a.statement && { description: trimText(a.statement, 500) }),
        ...(absoluteUrl(a.avatar_url) && { image: absoluteUrl(a.avatar_url) }),
        ...(sameAs.length && { sameAs }),
      },
      ...(works.length
        ? [
            {
              "@type": "ItemList",
              name: `Works by ${a.display_name}`,
              itemListElement: works.map((w, i) => ({
                "@type": "ListItem",
                position: i + 1,
                url: absoluteUrl(artworkPath(w.slug)),
                name: w.title,
              })),
            },
          ]
        : []),
      breadcrumbJsonLd([
        { name: "Home", path: "/" },
        { name: "Artists", path: "/artists" },
        { name: a.display_name, path: artistPath(a.slug) },
      ]),
    ],
  };
}
