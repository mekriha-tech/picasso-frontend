import { NOINDEX } from "@/lib/seo";

// The visitor's own pages: never worth showing in search results.
export const metadata = { title: "Ask a question", ...NOINDEX };

export default function Layout({ children }) {
  return children;
}
