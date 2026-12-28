"use client";

import Image from "next/image";
import { useEffect, useImperativeHandle, useMemo, useRef, type Ref } from "react";
import type { Flagship, Shot } from "@/data/flagships";
import { sceneShots } from "@/data/flagships";
import type { Project } from "@/data/types";
import { SceneCopy, type ExploreHandler } from "../SceneCopy";
import { clamp01, createWriter, easeInOut, seg, type SceneHandle } from "../stage-loop";

type Props = {
  flagship: Flagship;
  project: Project;
  onExplore: ExploreHandler;
  anchorId?: string;
  ref?: Ref<SceneHandle>;
};

const { james } = sceneShots;
/** Hung left to right (top to bottom when narrow): the landing page, a set gallery, the phone. */
const HANG: readonly { shot: Shot; size: "md" | "lg" | "sm"; where: string }[] = [
  { shot: james.landing, size: "md", where: "Landing page" },
  { shot: james.moment, size: "lg", where: "Film & television gallery" },
  { shot: james.mobileLanding, size: "sm", where: "Landing page on a phone" },
];

/**
 * James CD Robbins, "The Exhibition": the site's own captures hung as framed works on a dark
 * gallery wall, with a travelling gallery light picking each one out as the scroll moves on.
 */
export function Exhibition({ flagship, project, onExplore, anchorId, ref }: Props) {
  const rootRef = useRef<HTMLElement>(null);
  const writer = useMemo(() => createWriter(), []);
  const geometry = useRef({ centers: [0, 0, 0], travel: 0, narrow: false });
  const els = useRef<{ hang: HTMLElement | null; light: HTMLElement | null; wall: HTMLElement | null; frames: HTMLElement[] }>({
    hang: null,
    light: null,
    wall: null,
    frames: [],
  });

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const hang = root.querySelector<HTMLElement>("[data-hang]");
    const room = root.querySelector<HTMLElement>("[data-room]");
    const frames = Array.from(root.querySelectorAll<HTMLElement>("[data-frame]"));
    els.current = {
      hang,
      light: root.querySelector<HTMLElement>("[data-light]"),
      wall: root.querySelector<HTMLElement>("[data-wall]"),
      frames,
    };
    const measure = () => {
      if (!hang || !room) return;
      const narrow = getComputedStyle(hang).flexDirection === "column";
      geometry.current = {
        narrow,
        // Layout positions (offset*), so transforms never feed back into the measurement.
        centers: frames.map((f) => (narrow ? f.offsetTop + f.offsetHeight / 2 : f.offsetLeft + f.offsetWidth / 2)),
        travel: narrow ? Math.max(0, hang.offsetHeight - room.clientHeight) : 0,
      };
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (hang) ro.observe(hang);
    if (room) ro.observe(room);
    return () => ro.disconnect();
  }, []);

  useImperativeHandle(
    ref,
    (): SceneHandle => ({
      render(local, { reduce }) {
        const { put } = writer;
        const { centers, travel, narrow } = geometry.current;
        const { hang, light, wall, frames } = els.current;
        if (reduce) {
          put(hang, "transform", "");
          put(wall, "transform", "");
          put(light, "opacity", "0");
          frames.forEach((f) => {
            put(f, "--lit", "1");
            put(f, "transform", "");
          });
          return;
        }
        // The light rests on each frame in turn, gliding between them.
        const pos = easeInOut(seg(local, 0.08, 0.9)) * (centers.length - 1);
        const i = Math.min(centers.length - 2, Math.floor(pos));
        const at = centers[i] + (centers[i + 1] - centers[i]) * easeInOut(clamp01(pos - i));
        const drift = narrow ? -travel * local : 0;
        put(hang, "transform", narrow ? `translate3d(0,${drift.toFixed(1)}px,0)` : `translate3d(${(4 - 8 * local).toFixed(3)}vw,0,0)`);
        // The wall moves at 0.4× the frames.
        put(wall, "transform", narrow ? `translate3d(0,${(drift * 0.4).toFixed(1)}px,0)` : `translate3d(${((4 - 8 * local) * 0.4).toFixed(3)}vw,0,0)`);
        put(light, "opacity", "1");
        put(light, "transform", narrow ? `translate3d(-50%,${at.toFixed(1)}px,0) translateY(-50%)` : `translate3d(${at.toFixed(1)}px,-50%,0) translateX(-50%)`);
        frames.forEach((f, k) => {
          const lit = clamp01(1 - Math.abs(pos - k) * 1.5);
          put(f, "--lit", lit.toFixed(3));
          // Narrow frames fill the column, so only the light picks them out there.
          put(f, "transform", narrow ? "" : `scale(${(1 + 0.025 * lit).toFixed(4)})`);
        });
      },
    }),
    [writer],
  );

  return (
    <article
      ref={rootRef}
      id={anchorId}
      className="fs-scene fs-exhibition"
      data-flagship={flagship.slug}
      data-tone="dark"
      aria-labelledby="fs-title-james"
    >
      <div className="fs-exhibition__wall" data-wall aria-hidden="true" />
      <header className="fs-exhibition__head" data-flagship-copy>
        <h3 id="fs-title-james" className="fs-exhibition__title">
          James CD Robbins
        </h3>
        <p className="fs-exhibition__sub">{project.role} · The Exhibition</p>
      </header>
      <div className="fs-exhibition__room" data-room>
        <div className="fs-exhibition__hang" data-hang>
          <div className="fs-exhibition__light" data-light aria-hidden="true" />
          {HANG.map(({ shot, size, where }) => (
            <figure key={shot.src} className={`fs-frame fs-frame--${size}`} data-frame>
              <button
                type="button"
                className="fs-frame__work"
                aria-label={`Explore project, starting at: ${where}`}
                onClick={(event) => onExplore(flagship.shots.indexOf(shot), event.currentTarget)}
              >
                <Image
                  src={shot.src}
                  alt={shot.alt}
                  width={shot.width}
                  height={shot.height}
                  sizes={size === "sm" ? "(max-width: 767px) 46vw, 12vw" : "(max-width: 767px) 88vw, 40vw"}
                  priority={size === "lg"}
                />
                <span className="fs-frame__shade" aria-hidden="true" />
              </button>
              <figcaption className="fs-frame__label">
                <span className="fs-frame__name">{where}</span>
                <span>
                  {shot.device === "mobile" ? "Captured on a phone, 390 px" : "Captured on desktop, 1440 px"}
                </span>
                <span>jamescdrobbins.com</span>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
      <SceneCopy project={project} number={1} title={null} onExplore={onExplore} className="fs-exhibition__copy" />
    </article>
  );
}
