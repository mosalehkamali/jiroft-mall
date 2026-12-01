"use client";

import { useEffect, useRef, useState } from "react";
import { isTopBannerVideo } from "@/lib/topBanner";

const MEDIA = "block h-auto w-full";
const MOBILE_QUERY = "(max-width: 767px)"; // Tailwind's md
const DESKTOP_QUERY = "(min-width: 768px)";

// Muted + playsInline is what lets browsers (iOS included) autoplay it; no controls, like a GIF.
// With `media`, the video is one of two CSS-switched elements: it loads nothing until its
// breakpoint matches, then plays (and pauses again if the window crosses back).
function BannerVideo({ src, className, onError, media }) {
  const ref = useRef(null);
  useEffect(() => {
    if (!media) return;
    const query = window.matchMedia(media);
    const sync = () => {
      const video = ref.current;
      if (!video) return;
      if (query.matches) video.play().catch(() => {});
      else video.pause();
    };
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, [media]);
  return (
    <video ref={ref} src={src} className={className} autoPlay={!media} preload={media ? "none" : "auto"}
      muted loop playsInline aria-hidden="true" onError={onError} />
  );
}

// One image or video for the whole width. The height comes from the file's own aspect ratio (never cropped).
function BannerMedia({ image, mobileImage, onError }) {
  const video = isTopBannerVideo(image);
  const mobileVideo = isTopBannerVideo(mobileImage);

  if (!mobileImage || (!video && !mobileVideo)) {
    if (video) return <BannerVideo src={image} className={MEDIA} onError={onError} />;
    return (
      <picture>
        {mobileImage && <source media={MOBILE_QUERY} srcSet={mobileImage} />}
        <img src={image} alt="" className={MEDIA} onError={onError} />
      </picture>
    );
  }
  // A video on either side: two elements switched by CSS. Videos load only on their own breakpoint;
  // a hidden image still downloads, which is fine at banner size.
  /* eslint-disable @next/next/no-img-element -- plain media, no Next optimisation needed for a banner */
  const mobile = mobileVideo
    ? <BannerVideo src={mobileImage} className={`${MEDIA} md:hidden`} onError={onError} media={MOBILE_QUERY} />
    : <img src={mobileImage} alt="" className={`${MEDIA} md:hidden`} onError={onError} />;
  const desktop = video
    ? <BannerVideo src={image} className={`${MEDIA} hidden md:block`} onError={onError} media={DESKTOP_QUERY} />
    : <img src={image} alt="" className={`${MEDIA} hidden md:block`} onError={onError} />;
  /* eslint-enable @next/next/no-img-element */
  return <>{mobile}{desktop}</>;
}

export default function TopBanner({ banner }) {
  const [closed, setClosed] = useState(false);
  if (closed) return null;
  const media = <BannerMedia image={banner.image} mobileImage={banner.mobileImage} onError={() => setClosed(true)} />;
  return (
    <aside aria-label="بنر فروشگاه" className="relative w-full overflow-hidden">
      {banner.href ? (
        <a href={banner.href} aria-label="مشاهده صفحه معرفی‌شده در بنر" className="block">{media}</a>
      ) : media}
      <button type="button" aria-label="بستن بنر" onClick={() => setClosed(true)}
        className="absolute end-2 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-full bg-black/70 text-lg text-white focus-visible:outline-2 md:size-11 md:text-2xl">
        <span aria-hidden="true">×</span>
      </button>
    </aside>
  );
}
