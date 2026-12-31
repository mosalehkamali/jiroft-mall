import { getImageProps } from "next/image";

const sourceProps = (src, sizes) =>
  getImageProps({
    src,
    alt: "",
    fill: true,
    sizes,
    // Local placeholders are served as-is by the custom CDN loader.
    unoptimized: typeof src === "string" && src.startsWith("/") && !src.startsWith("/api/media/"),
  }).props;

// Keep the native image's existing layout and error handling. Only the resource
// selection is delegated to Next's configured media loader.
// `mobileSrc` (optional) replaces the image below 768px; the <picture> is
// `display: contents`, so the <img> keeps exactly the layout it has without one.
export default function ResponsiveImage({
  src,
  mobileSrc,
  alt = "",
  sizes = "100vw",
  loading = "eager",
  ...rest
}) {
  const props = sourceProps(src, sizes);
  // eslint-disable-next-line @next/next/no-img-element
  const img = <img {...rest} src={props.src} srcSet={props.srcSet} sizes={props.sizes} alt={alt} loading={loading} />;
  if (!mobileSrc) return img;
  const mobile = sourceProps(mobileSrc, sizes);
  return (
    <picture className="contents">
      <source media="(max-width: 767px)" srcSet={mobile.srcSet || mobile.src} sizes={mobile.sizes} />
      {img}
    </picture>
  );
}
