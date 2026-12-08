import StudioShell from "@/components/studio/StudioShell";

export const metadata = { title: "Studio" };

export default function StudioLayout({ children }) {
  return <StudioShell>{children}</StudioShell>;
}
