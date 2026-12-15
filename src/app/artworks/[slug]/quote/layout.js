import { NOINDEX } from "@/lib/seo";

// Private or sign-in pages: never worth showing in search results.
export const metadata = { title: "Request a shipping quote", ...NOINDEX };

export default function Layout({ children }) {
  return children;
}
