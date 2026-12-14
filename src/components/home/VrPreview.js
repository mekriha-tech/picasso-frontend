import GalleryWall from "@/components/home/GalleryWall";

// The landing page's introduction to the VR gallery, with real paintings on its wall.
export default function VrPreview({ works = [] }) {
  return (
    <section className="border-t border-border">
      <div className="mx-auto grid max-w-6xl items-center gap-6 px-6 py-8 md:grid-cols-2 md:gap-10 md:py-10">
        <div>
          <p className="text-xs uppercase tracking-widest text-muted-foreground">Virtual gallery</p>
          <h2 className="mt-3 text-3xl font-medium tracking-tight">Walk through the gallery</h2>
          <p className="mt-4 text-muted-foreground">
            Step inside a virtual exhibition and see the work at scale.
          </p>
        </div>
        {/* On a phone the pictures come first, so they show above the fold. */}
        <div className="order-first min-w-0 md:order-none">
          <GalleryWall works={works} tone="light" />
        </div>
      </div>
    </section>
  );
}
