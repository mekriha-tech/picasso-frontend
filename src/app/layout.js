import "./globals.css";
import SessionGuard from "@/components/SessionGuard";
import SiteFooter from "@/components/SiteFooter";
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

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <SessionGuard>
          {children}
          <SiteFooter />
        </SessionGuard>
      </body>
    </html>
  );
}
