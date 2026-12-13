import "./globals.css";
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
};

export default async function RootLayout({ children }) {
  const rates = await getRates();
  return (
    <html lang="en">
      <body>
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
