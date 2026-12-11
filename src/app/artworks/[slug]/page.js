import { notFound } from "next/navigation";
import JsonLd from "@/components/JsonLd";
import { getPublicArtwork } from "@/lib/catalogue-server";
import { artworkJsonLd, artworkMetadata, NOINDEX } from "@/lib/seo";
import ArtworkView from "./ArtworkView";

// Rendered on the server so search engines and AI crawlers get the real content, not "Loading".
// The server only sees what a logged-out visitor may see (the teaser set); ArtworkView then
// re-reads the work in the browser with the visitor's token.
export async function generateMetadata({ params }) {
  const { slug } = await params;
  const record = await getPublicArtwork(slug);
  if (record.state === "notfound") notFound();
  if (record.state === "ok") return artworkMetadata(record.data);
  // Outside the public preview, or the API is down: nothing worth indexing.
  return { title: { absolute: "Artwork | Canvico" }, ...NOINDEX };
}

export default async function ArtworkPage({ params }) {
  const { slug } = await params;
  const record = await getPublicArtwork(slug);
  if (record.state === "notfound") notFound();
  if (record.state !== "ok") return <ArtworkView initialState={record.state === "login" ? "login" : "loading"} />;
  return (
    <>
      <JsonLd data={artworkJsonLd(record.data)} />
      <ArtworkView initial={record.data} />
    </>
  );
}
