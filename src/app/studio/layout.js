import StudioShell from "@/components/studio/StudioShell";
import { NOINDEX } from "@/lib/seo";

export const metadata = { title: "Studio", ...NOINDEX };

export default function StudioLayout({ children }) {
  return <StudioShell>{children}</StudioShell>;
}
