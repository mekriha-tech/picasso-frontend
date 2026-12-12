import GalleryView from "./GalleryView";

export const metadata = {
  title: "VR gallery",
  description: "Walk through the Canvico virtual gallery and see original art at scale, on your phone or computer.",
  alternates: { canonical: "/gallery" },
};

export default function GalleryPage() {
  return <GalleryView />;
}
