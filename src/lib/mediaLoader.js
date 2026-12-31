export default function mediaLoader({ src, width, quality }) {
  if (typeof src !== "string") return src;
  if (/^\/api\/media\/[a-f0-9]{24}\.(jpg|png|webp|avif)$/.test(src))
    return `${src}?w=${width}&q=${quality === 85 ? 85 : 80}`;
  if (src.startsWith("https://res.cloudinary.com/") && src.includes("/upload/"))
    return src.replace("/upload/", `/upload/f_auto,c_limit,w_${width},q_${quality || "auto"}/`);
  return src;
}
