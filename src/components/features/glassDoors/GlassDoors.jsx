"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { SHARDS, shardClipPath } from "@/lib/glassShards";
import { LETTERING, LETTER_STROKE, dotPath, letteringBox } from "@/lib/glassLettering";
import { mountGlass } from "./glassRenderer";
import styles from "./GlassDoors.module.css";

function Name({ label }) {
  const art = LETTERING[label];
  if (!art) return <b>{label}</b>;
  return (
    <svg viewBox={letteringBox(art)} aria-hidden="true">
      <path d={art.lines} fill="none" stroke="currentColor" strokeWidth={LETTER_STROKE} strokeMiterlimit={6} />
      <path d={art.dots.map(dotPath).join("")} fill="var(--color-secondary)" />
    </svg>
  );
}

/**
 * شیشه‌ی چهارتکه: هر ذوزنقه پیوندِ یک صفحه.
 * پیوندها HTML و با همان شکلِ تکه بریده شده‌اند؛ شیشه روی canvas کشیده می‌شود (glassRenderer).
 * تا آماده شدنِ canvas، یا بدونِ WebGL، همان تکه‌ها با عکس در CSS دیده می‌شوند.
 */
export default function GlassDoors({ doors = [] }) {
  const slab = useRef(null);
  const canvas = useRef(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!slab.current) return;
    return mountGlass({
      slab: slab.current,
      canvas: canvas.current,
      doors,
      onReady: () => setReady(true),
      onLost: () => setReady(false),
    });
  }, [doors]);

  if (!doors.length) return null;

  return (
    <nav className={`site-container ${styles.section}`} aria-label="بخش‌های فروشگاه">
      <div ref={slab} className={styles.slab} data-ready={ready}>
        <canvas ref={canvas} className={styles.canvas} aria-hidden="true" />
        {doors.map(({ label, href, image }, i) => (
          <Link key={href} href={href} aria-label={label} className={styles.shard} style={{ "--wide": shardClipPath(SHARDS.wide[i]), "--tall": shardClipPath(SHARDS.tall[i]) }} data-shard={i}>
            <span className={styles.fallback}>
              <Image src={image} alt="" fill sizes="(max-width: 767px) 60vw, 40vw" draggable={false} />
            </span>
            <span className={styles.label} data-label><Name label={label} /></span>
          </Link>
        ))}
      </div>
    </nav>
  );
}
