import Link from "next/link";
import ArtImage from "./ArtImage";
import MasterBadge from "./MasterBadge";
import { Estimate } from "./Price";
import { unavailableLabel } from "@/lib/availability";
import { formatINR } from "@/lib/format";
import { cardImage } from "@/lib/images";

const BADGES = { auction: "On display", sale: "For sale", display: "On display", sold: "Sold" };

export default function ArtworkCard({ artwork, href }) {
  const price = formatINR(artwork.price ?? artwork.sold_price);
  return (
    <Link href={href ?? `/artworks/${artwork.slug}`} className="group block">
      <div className="aspect-[4/5] overflow-hidden bg-muted">
        <ArtImage
          src={cardImage(artwork)}
          alt={artwork.title}
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
        />
      </div>
      <div className="mt-3 flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-medium text-foreground">{artwork.title}</h3>
          <p className="text-sm text-muted-foreground">{artwork.artist?.display_name}</p>
          <MasterBadge of={artwork} />
        </div>
        <div className="text-right text-xs text-muted-foreground">
          <p className="uppercase tracking-wide">{unavailableLabel(artwork) ?? BADGES[artwork.badge] ?? artwork.badge}</p>
          {price && <p className="mt-0.5 whitespace-nowrap text-sm text-foreground">{price}</p>}
          <Estimate amount={artwork.price ?? artwork.sold_price} className="block whitespace-nowrap" />
        </div>
      </div>
    </Link>
  );
}
