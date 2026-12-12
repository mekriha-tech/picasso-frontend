import { getPublicGallery } from "@/lib/catalogue-server";
import GalleryView from "./GalleryView";

export const metadata = {
  title: "VR gallery",
  description: "Walk through the Canvico virtual gallery and see original art at scale, on your phone or computer.",
  alternates: { canonical: "/gallery" },
};

export default async function GalleryPage() {
  return <GalleryView initial={await getPublicGallery()} />;
}
