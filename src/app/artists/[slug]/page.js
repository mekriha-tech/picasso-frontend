import { notFound } from "next/navigation";
import JsonLd from "@/components/JsonLd";
import { getPublicArtist } from "@/lib/catalogue-server";
import { artistJsonLd, artistMetadata, NOINDEX } from "@/lib/seo";
import ArtistView from "./ArtistView";

// Rendered on the server so search engines and AI crawlers get the real content, not "Loading".
// A logged-out request sees only the teaser selection of works; ArtistView re-reads the artist in
// the browser with the visitor's token.
export async function generateMetadata({ params }) {
  const { slug } = await params;
  const record = await getPublicArtist(slug);
  if (record.state === "notfound") notFound();
  if (record.state === "ok") return artistMetadata(record.data);
  return { title: { absolute: "Artist | Canvico" }, ...NOINDEX };
}

export default async function ArtistPage({ params }) {
  const { slug } = await params;
  const record = await getPublicArtist(slug);
  if (record.state === "notfound") notFound();
  if (record.state !== "ok") return <ArtistView />;
  return (
    <>
      <JsonLd data={artistJsonLd(record.data)} />
      <ArtistView initial={record.data} />
    </>
  );
}
