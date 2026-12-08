import GalleryWall from "@/components/home/GalleryWall";

// The landing page's introduction to the VR gallery, with real paintings on its wall.
export default function VrPreview({ cta, works = [] }) {
  return (
    <section className="border-t border-border">
      <div className="mx-auto grid max-w-6xl items-center gap-10 px-6 py-20 md:grid-cols-2">
        <div>
          <p className="text-xs uppercase tracking-widest text-muted-foreground">Virtual gallery</p>
          <h2 className="mt-3 text-3xl font-medium tracking-tight">Walk through the gallery</h2>
          <p className="mt-4 text-muted-foreground">
            Step inside a virtual exhibition and see the work at scale. Log in to enter.
          </p>
          <div className="mt-6">{cta}</div>
        </div>
        <div className="min-w-0">
          <GalleryWall works={works} tone="light" />
        </div>
      </div>
    </section>
  );
}
