import "./globals.css";
import ImageGuard from "@/components/ImageGuard";
import PriceProvider from "@/components/Price";
import SessionGuard from "@/components/SessionGuard";
import SiteFooter from "@/components/SiteFooter";
import { getRates } from "@/lib/rates-server";
import { SITE_DESCRIPTION, SITE_URL } from "@/lib/site";

// The icons and the social image are the files next to this one (icon.png, opengraph-image.png...).
export const metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "Canvico — original art and a virtual gallery", template: "%s | Canvico" },
  description: SITE_DESCRIPTION,
  applicationName: "Canvico",
  openGraph: { siteName: "Canvico", type: "website" },
  twitter: { card: "summary_large_image" },
  // Pages stay indexable, but Google Images is asked not to list the artwork pictures, and "noai,
  // noimageai" asks AI crawlers not to use them. These are requests, not enforcement. og:image is
  // kept so link previews (WhatsApp, social) still work. Pages that set their own robots (the
  // private ones) replace this.
  robots: { index: true, follow: true, noimageindex: true },
  other: { robots: "noai, noimageai" },
};

export default async function RootLayout({ children }) {
  const rates = await getRates();
  return (
    <html lang="en">
      <body>
        <ImageGuard />
        <PriceProvider rates={rates}>
          <SessionGuard>
            {children}
            <SiteFooter />
          </SessionGuard>
        </PriceProvider>
      </body>
    </html>
  );
}
