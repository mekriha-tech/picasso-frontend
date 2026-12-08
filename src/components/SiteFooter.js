"use client";

import { usePathname } from "next/navigation";
import LegalLinks from "@/components/legal/LegalLinks";

// These pages have a footer of their own, with the legal links in it.
const OWN_FOOTER = ["/", "/home"];

// The legal links under every other page (root layout).
export default function SiteFooter() {
  if (OWN_FOOTER.includes(usePathname())) return null;
  return (
    <footer className="border-t border-border bg-background px-6 py-6 text-xs text-muted-foreground">
      <LegalLinks className="justify-center" />
    </footer>
  );
}
