import { NOINDEX } from "@/lib/seo";

// Private or sign-in pages: never worth showing in search results.
export const metadata = { title: "Become an artist", ...NOINDEX };

export default function Layout({ children }) {
  return children;
}
