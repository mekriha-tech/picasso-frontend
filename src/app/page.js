import Link from "next/link";
import Logo from "@/components/Logo";
import LegalLinks from "@/components/legal/LegalLinks";
import ArtworkCard from "@/components/ArtworkCard";
import GalleryChooser from "@/components/GalleryChooser";
import LandingGate from "@/components/home/LandingGate";
import SiteHeader from "@/components/home/SiteHeader";
import VrPreview from "@/components/home/VrPreview";
import JsonLd from "@/components/JsonLd";
import { getLandingData } from "@/lib/catalogue-server";
import { homeJsonLd } from "@/lib/seo";
import { TRUST_LINE } from "@/lib/tier";

export const metadata = { alternates: { canonical: "/" } };

const btn = "rounded-full bg-primary px-5 py-2.5 text-sm text-primary-foreground";

export default async function LandingPage() {
  const { artworks, masters, emerging, galleries } = await getLandingData();
  const items = artworks?.items ?? [];
  const masterItems = masters?.items ?? [];
  const emergingItems = emerging?.items ?? [];
  const tiered = masterItems.length + emergingItems.length > 0;

  return (
    <LandingGate>
      <JsonLd data={homeJsonLd()} />
      <div className="min-h-screen bg-background text-foreground">
        <SiteHeader
          guest={
            <>
              <Link href="/login">Log in</Link>
              <Link href="/signup" className={btn}>
                Sign up
              </Link>
            </>
          }
        />
        {/* Kept short so the gallery banner below shows without scrolling. */}
        <section className="mx-auto max-w-6xl px-6 pb-8 pt-10 md:pt-14">
          <h1 className="max-w-2xl text-balance text-3xl font-medium leading-tight tracking-tight sm:text-5xl">
            Experience original art in a VR gallery. Discover and buy artwork that moves you.
          </h1>
          <p className="mt-4 max-w-xl text-muted-foreground">
            Canvico is an online gallery of original art and the artists who make it. Browse a selection below. Create a free account to see the full collection.
          </p>
          {/* One button. With several galleries it opens a list; a guest can enter the first, the rest ask for a login. */}
          <div className="mt-6 inline-block">
            <GalleryChooser className={btn} label="Enter Gallery" align="left" galleries={galleries?.items ?? []} />
          </div>
        </section>

        {/* No button of its own: Enter Gallery is just above, and the pictures lead there too. */}
        <VrPreview works={items} />

        <section className="mx-auto max-w-6xl border-t border-border px-6 pb-20 pt-12">
          <h2 className="mb-8 text-2xl font-medium tracking-tight">A first look</h2>
          {tiered ? (
            // Masters lead; Emerging Artists follow in a row of their own. Same card, same trust line.
            [["Master Artists", masterItems], ["Emerging Artists", emergingItems]]
              .filter(([, list]) => list.length)
              .map(([title, list]) => (
                <div key={title} className="mb-12">
                  <h3 className="mb-6 text-xl font-medium tracking-tight">{title}</h3>
                  <div className="grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-3 lg:grid-cols-4">
                    {list.map((a) => (
                      <ArtworkCard key={a.id} artwork={a} />
                    ))}
                  </div>
                </div>
              ))
          ) : items.length === 0 ? (
            <p className="text-muted-foreground">The gallery is being prepared. Please check back soon.</p>
          ) : (
            <div className="grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-3 lg:grid-cols-4">
              {items.map((a) => (
                <ArtworkCard key={a.id} artwork={a} />
              ))}
            </div>
          )}
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">{TRUST_LINE}</p>
          <div className="mt-12 flex flex-col items-center gap-3 border-t border-border pt-10 text-center">
            <p className="text-muted-foreground">There is more to see. Log in to explore the full collection.</p>
            <Link href="/login?next=/home" className={btn}>
              Log in to see more
            </Link>
          </div>
        </section>

        <footer className="flex flex-col items-center gap-3 border-t border-border py-8 text-xs text-muted-foreground">
          <Logo className="h-10" sizes="94px" />
          <LegalLinks className="justify-center" />
          <p>© Canvico</p>
        </footer>
      </div>
    </LandingGate>
  );
}
