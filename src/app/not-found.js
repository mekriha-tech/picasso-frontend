import Link from "next/link";
import SiteHeader from "@/components/home/SiteHeader";

export const metadata = { title: { absolute: "Page not found | Canvico" }, robots: { index: false } };

export default function NotFound() {
  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <main className="mx-auto max-w-xl px-6 py-24 text-center">
        <h1 className="text-2xl font-medium tracking-tight">Page not found</h1>
        <p className="mt-3 text-muted-foreground">
          We could not find that page.{" "}
          <Link href="/" className="underline">
            Back to the gallery
          </Link>
        </p>
      </main>
    </div>
  );
}
