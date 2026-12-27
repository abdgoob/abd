"use client";

import Image from "next/image";
import { useState } from "react";
import type { ProjectMedia } from "@/data/types";

type Props = {
  device: "desktop" | "mobile";
  tall: ProjectMedia;
  liveUrl: string | null;
};

/**
 * The real page in a device frame: a tall capture of consecutive screens that scrolls inside the
 * frame, by wheel, touch or keyboard. Nothing is embedded: the live site opens in its own tab.
 */
export function ScrollPreview({ device, tall, liveUrl }: Props) {
  const [scrolled, setScrolled] = useState(false);
  return (
    <figure className={`fs-device fs-device--${device}`} data-preview>
      <div className="fs-device__bezel">
        <div
          className="fs-device__screen"
          tabIndex={0}
          role="region"
          aria-label={`${tall.label}: ${tall.alt}`}
          data-lenis-prevent
          onScroll={() => setScrolled(true)}
        >
          <Image
            src={tall.src}
            alt={tall.alt}
            width={tall.width}
            height={tall.height}
            sizes={device === "mobile" ? "(max-width: 767px) 70vw, 320px" : "(max-width: 767px) 92vw, 860px"}
          />
        </div>
        <span className="fs-device__hint" data-hidden={scrolled ? "" : undefined} aria-hidden="true">
          Scroll the real page
        </span>
      </div>
      <figcaption className="fs-device__caption">
        <span>Captured from the live site</span>
        {liveUrl ? (
          <a href={liveUrl} target="_blank" rel="noopener noreferrer" data-preview-live>
            Open live site <span aria-hidden="true">↗</span>
          </a>
        ) : null}
      </figcaption>
    </figure>
  );
}
