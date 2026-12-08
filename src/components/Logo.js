import Image from "next/image";

// The Canvico logo (maroon on transparent): light backgrounds only.
// `className` sets the height; the width follows the file's 1125x482 shape.
export default function Logo({ className = "h-11", sizes = "120px", alt = "Canvico" }) {
  return (
    <Image
      src="/brand/canvico-logo.png"
      alt={alt}
      width={1125}
      height={482}
      sizes={sizes}
      loading="eager"
      className={`w-auto max-w-none ${className}`}
    />
  );
}
