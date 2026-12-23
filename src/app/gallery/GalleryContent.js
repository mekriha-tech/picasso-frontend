import Link from "next/link";
import ArtImage from "@/components/ArtImage";
import ArtworkCard from "@/components/ArtworkCard";
import VrGallery from "@/components/VrGallery";
import { loginPath } from "@/lib/redirect";

const action = "inline-flex min-h-11 items-center rounded-full border border-border-strong px-6 text-sm font-medium";

export const galleryPath = (slug) => `/gallery?g=${encodeURIComponent(slug)}`;

// Only ever frame an https page.
function httpsUrl(value) {
  try {
    return new URL(value).protocol === "https:" ? value : null;
  } catch {
    return null;
  }
}

const byWallPosition = (a, b) => (a.wall_position ?? Infinity) - (b.wall_position ?? Infinity);

function Locked({ gallery, guest }) {
  return (
    <div className="rounded-lg border border-border p-6 text-center">
      {gallery.cover_image_url && (
        <ArtImage src={gallery.cover_image_url} alt="" className="mx-auto mb-4 max-h-80 w-full object-contain" />
      )}
      <p className="text-muted-foreground">This gallery is for members.</p>
      {guest && (
        <Link href={loginPath(galleryPath(gallery.slug))} className={`${action} mt-4`}>
          Log in to enter
        </Link>
      )}
    </div>
  );
}

// One gallery. `detail` is null while loading; a locked gallery has no tour and no works.
export default function GalleryContent({ gallery, detail, failed, guest }) {
  if (gallery.locked || detail?.locked) return <Locked gallery={gallery} guest={guest} />;
  if (!detail) {
    return (
      <p role="status" className="text-muted-foreground">
        {failed ? "We couldn’t open this gallery. Please try again in a moment." : "Loading…"}
      </p>
    );
  }
  const tour = detail.viewer_kind === "vendor_embed" && httpsUrl(detail.vr_tour_url);
  if (tour) return <VrGallery key={tour} title={detail.title} url={tour} loginHref={guest ? loginPath("/gallery") : null} headset />;
  // Canvico's own rooms have no 3D viewer yet: hang the works as a flat wall, in order.
  if (detail.viewer_kind === "first_party" && detail.artworks?.length) {
    return (
      <ul className="grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3 lg:grid-cols-4">
        {[...detail.artworks].sort(byWallPosition).map((work) => (
          <li key={work.id}>
            <ArtworkCard artwork={work} />
          </li>
        ))}
      </ul>
    );
  }
  return <p className="text-muted-foreground">This gallery can’t be shown here yet.</p>;
}

export function GalleryList({ galleries, guest, onEnter }) {
  if (!galleries.length) return null;
  return (
    <section aria-labelledby="more-galleries" className="mt-12">
      <h2 id="more-galleries" className="mb-4 text-xl font-semibold tracking-tight">
        More galleries
      </h2>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {galleries.map((g) => (
          <li key={g.slug} className="flex flex-col rounded-lg border border-border p-4">
            <div className="aspect-video overflow-hidden rounded-md bg-muted">
              <ArtImage src={g.cover_image_url} alt="" className="h-full w-full object-cover" fallbackClassName="h-full w-full" />
            </div>
            <h3 className="mt-3 font-medium">{g.title}</h3>
            {g.description && <p className="mt-1 line-clamp-3 text-sm text-muted-foreground">{g.description}</p>}
            <div className="mt-auto pt-3">
              {!g.locked ? (
                <button type="button" onClick={() => onEnter(g.slug)} className={action}>
                  Enter <span className="sr-only">{g.title}</span>
                </button>
              ) : (
                guest && (
                  <Link href={loginPath(galleryPath(g.slug))} className={action}>
                    Log in to enter <span className="sr-only">{g.title}</span>
                  </Link>
                )
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
