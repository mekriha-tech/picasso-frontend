import "./globals.css";
import SessionGuard from "@/components/SessionGuard";

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <SessionGuard>{children}</SessionGuard>
      </body>
    </html>
  );
}
