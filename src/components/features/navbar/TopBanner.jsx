"use client";

import { useState } from "react";
import AutoVideo from "@/components/common/AutoVideo";
import { MOBILE_QUERY, DESKTOP_QUERY } from "@/lib/mediaVideo";
import { isTopBannerVideo } from "@/lib/topBanner";

const MEDIA = "block h-auto w-full";

// One image or video for the whole width. The height comes from the file's own aspect ratio (never cropped).
function BannerMedia({ image, mobileImage, onError }) {
  const video = isTopBannerVideo(image);
  const mobileVideo = isTopBannerVideo(mobileImage);

  if (!mobileImage || (!video && !mobileVideo)) {
    if (video) return <AutoVideo src={image} className={MEDIA} onError={onError} />;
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
    ? <AutoVideo src={mobileImage} className={`${MEDIA} md:hidden`} onError={onError} media={MOBILE_QUERY} />
    : <img src={mobileImage} alt="" className={`${MEDIA} md:hidden`} onError={onError} />;
  const desktop = video
    ? <AutoVideo src={image} className={`${MEDIA} hidden md:block`} onError={onError} media={DESKTOP_QUERY} />
    : <img src={image} alt="" className={`${MEDIA} hidden md:block`} onError={onError} />;
  /* eslint-enable @next/next/no-img-element */
  return <>{mobile}{desktop}</>;
}

export default function TopBanner({ banner }) {
  const [closed, setClosed] = useState(false);
  if (closed) return null;
  const media = <BannerMedia image={banner.image} mobileImage={banner.mobileImage} onError={() => setClosed(true)} />;
  return (
    <aside data-top-banner aria-label="بنر فروشگاه" className="relative w-full overflow-hidden">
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
