import Image from "next/image";
import Link from "next/link";

export default function ImageOnlyBanner({ banner, preview }) {
  const { images, link, position } = banner;
  const src = images instanceof Map ? images.get("imageUrl") : images?.imageUrl;
  if (!src) return null;

  const image = (
    <Image
      src={src}
      alt={banner.title || (link ? "مشاهده پیشنهاد بنر" : "")}
      fill
      sizes={position === "strip" ? "100vw" : "(max-width: 768px) 100vw, 65vw"}
      className="object-cover"
    />
  );
  const className = "relative block h-full w-full overflow-hidden";
  return link && !preview ? (
    <Link href={link} className={className}>{image}</Link>
  ) : (
    <div className={className}>{image}</div>
  );
}
