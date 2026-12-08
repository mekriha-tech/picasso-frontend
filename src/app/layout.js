import "./globals.css";
import SessionGuard from "@/components/SessionGuard";
import SiteFooter from "@/components/SiteFooter";

// Social previews need absolute image URLs. Railway provides RAILWAY_PUBLIC_DOMAIN; set SITE_URL
// to use a custom domain instead. Both are read at build time.
const siteUrl =
  process.env.SITE_URL ||
  (process.env.RAILWAY_PUBLIC_DOMAIN ? `https://${process.env.RAILWAY_PUBLIC_DOMAIN}` : "http://localhost:3000");

// The icons and the social image are the files next to this one (icon.png, opengraph-image.png...).
export const metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: "Canvico — original art and a virtual gallery", template: "%s · Canvico" },
  description: "Original art, shown online and in a virtual gallery.",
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
