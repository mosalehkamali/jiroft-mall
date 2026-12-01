"use client";

import { useEffect, useRef } from "react";

/**
 * A muted, looping, inline video that behaves like a GIF (muted + playsInline is what lets
 * iOS autoplay it). Without `media`/`active` it simply autoplays.
 * - `media`: a media query; the video loads nothing until it matches, then plays (and pauses
 *   again if the window crosses back). For one of two CSS-switched breakpoint variants.
 * - `active`: play only while true (e.g. the visible carousel slide); loads metadata only until then.
 */
export default function AutoVideo({ src, className, style, media, active, onError }) {
  const ref = useRef(null);
  const gated = media !== undefined || active !== undefined;

  useEffect(() => {
    if (!gated) return;
    const query = media ? window.matchMedia(media) : null;
    const sync = () => {
      const video = ref.current;
      if (!video) return;
      if (active !== false && (!query || query.matches)) video.play().catch(() => {});
      else video.pause();
    };
    sync();
    query?.addEventListener("change", sync);
    return () => query?.removeEventListener("change", sync);
  }, [gated, media, active]);

  return (
    <video ref={ref} src={src} className={className} style={style}
      autoPlay={!gated} preload={media ? "none" : gated ? "metadata" : "auto"}
      muted loop playsInline aria-hidden="true" onError={onError} />
  );
}
