"use client";

import Image from "next/image";
import { useEffect, useImperativeHandle, useMemo, useRef, type Ref } from "react";
import type { Flagship, Shot } from "@/data/flagships";
import { prodwbDither, sceneShots } from "@/data/flagships";
import type { Project } from "@/data/types";
import { SceneCopy, type ExploreHandler } from "../SceneCopy";
import { createWriter, glide, lerp, seg, type SceneHandle } from "../stage-loop";

type Props = {
  flagship: Flagship;
  project: Project;
  onExplore: ExploreHandler;
  anchorId?: string;
  ref?: Ref<SceneHandle>;
};

const { prodwb } = sceneShots;
/** Three clips on the arrangement: each one a captured section and its dithered twin. */
const CLIPS: readonly { shot: Shot; dither: string; name: string }[] = [
  { shot: prodwb.hero, dither: prodwbDither.hero, name: "Hero" },
  { shot: prodwb.works, dither: prodwbDither.works, name: "Selected works" },
  { shot: prodwb.vault, dither: prodwbDither.vault, name: "The Vault" },
];

/** Half the length of a dissolve between two clips, in clips. */
const BLEND = 0.24;
/** The stretch of each clip in which the playhead crosses the monitor. */
const SWEEP = [0.22, 0.76] as const;

/** Decorative arrangement lanes: bar lengths in % of a lane (no audio, purely a drawing). */
const LANES = [
  [8, 14, 6, 22, 10, 18, 12],
  [20, 6, 16, 8, 24, 12, 4],
  [4, 26, 10, 14, 6, 20, 10],
] as const;

/**
 * PRODWB, "The Session": a session view where a red playhead scrubs the arrangement and clears
 * each section of the real site out of its dither, a nod to the site's own DitherVeil.
 */
export function Session({ flagship, project, onExplore, anchorId, ref }: Props) {
  const rootRef = useRef<HTMLElement>(null);
  const writer = useMemo(() => createWriter(), []);
  const geometry = useRef({ lanes: 0, width: 0, height: 0, narrow: false });
  const els = useRef<{
    playhead: HTMLElement | null;
    scrub: HTMLElement | null;
    clips: HTMLElement[];
    dithers: HTMLElement[];
    blocks: HTMLElement[];
    now: HTMLElement | null;
  }>({ playhead: null, scrub: null, clips: [], dithers: [], blocks: [], now: null });

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const lanes = root.querySelector<HTMLElement>("[data-lanes]");
    const monitor = root.querySelector<HTMLElement>("[data-monitor]");
    els.current = {
      playhead: root.querySelector<HTMLElement>("[data-playhead]"),
      scrub: root.querySelector<HTMLElement>("[data-scrub]"),
      clips: Array.from(root.querySelectorAll<HTMLElement>("[data-clip]")),
      dithers: Array.from(root.querySelectorAll<HTMLElement>("[data-session-dither]")),
      blocks: Array.from(root.querySelectorAll<HTMLElement>("[data-block]")),
      now: root.querySelector<HTMLElement>("[data-now]"),
    };
    const measure = () => {
      geometry.current = {
        narrow: window.matchMedia("(max-width: 767px)").matches,
        lanes: lanes?.clientWidth ?? 0,
        width: monitor?.clientWidth ?? 0,
        height: monitor?.clientHeight ?? 0,
      };
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (lanes) ro.observe(lanes);
    if (monitor) ro.observe(monitor);

    // The lens: a clear window under the pointer (or a held finger), drawn by a CSS mask.
    let raf = 0;
    let lx = -999;
    let ly = -999;
    const paint = () => {
      raf = 0;
      monitor?.style.setProperty("--lx", `${lx}px`);
      monitor?.style.setProperty("--ly", `${ly}px`);
    };
    const queue = () => {
      if (!raf) raf = requestAnimationFrame(paint);
    };
    const move = (event: PointerEvent) => {
      if (event.pointerType !== "mouse" && event.buttons === 0) return;
      const r = monitor!.getBoundingClientRect();
      lx = Math.round(event.clientX - r.left);
      ly = Math.round(event.clientY - r.top);
      queue();
    };
    const leave = () => {
      lx = -999;
      ly = -999;
      queue();
    };
    if (monitor) {
      monitor.addEventListener("pointermove", move);
      monitor.addEventListener("pointerdown", move);
      monitor.addEventListener("pointerleave", leave);
      monitor.addEventListener("pointerup", leave);
      monitor.addEventListener("pointercancel", leave);
    }
    return () => {
      ro.disconnect();
      if (raf) cancelAnimationFrame(raf);
      if (monitor) {
        monitor.removeEventListener("pointermove", move);
        monitor.removeEventListener("pointerdown", move);
        monitor.removeEventListener("pointerleave", leave);
        monitor.removeEventListener("pointerup", leave);
        monitor.removeEventListener("pointercancel", leave);
      }
    };
  }, []);

  useImperativeHandle(
    ref,
    (): SceneHandle => ({
      render(local, { reduce }) {
        const { put, attr } = writer;
        const { lanes, width, height, narrow } = geometry.current;
        const { playhead, scrub, clips, dithers, blocks, now } = els.current;
        if (reduce) {
          clips.forEach((c) => {
            for (const prop of ["visibility", "opacity", "transform"]) put(c, prop, "");
            c.inert = false;
          });
          dithers.forEach((d) => put(d, "clip-path", ""));
          return;
        }
        const pos = seg(local, 0.02, 0.98) * CLIPS.length;
        const active = Math.min(CLIPS.length - 1, Math.floor(pos));
        // The first section has nothing to dissolve from, so its sweep starts sooner.
        const from = (k: number) => k + (k ? SWEEP[0] : 0.08);
        const sweep = (k: number) => seg(pos, from(k), k + SWEEP[1]);
        const within = sweep(active);
        put(playhead, "transform", `translate3d(${((pos / CLIPS.length) * lanes).toFixed(1)}px,0,0)`);
        put(
          scrub,
          "transform",
          narrow ? `translate3d(0,${(within * height).toFixed(1)}px,0)` : `translate3d(${(within * width).toFixed(1)}px,0,0)`,
        );
        // The line fades out at the end of its sweep and in again at the next start, never jumping back in view.
        put(scrub, "opacity", (seg(pos, from(active) - 0.02, from(active) + 0.06) * (1 - seg(pos, active + SWEEP[1] - 0.04, active + SWEEP[1] + 0.04))).toFixed(3));
        // Each section dissolves in over the one before it, which stays whole underneath: no cut and no
        // dip to black. Shown clips inherit, so they go dark with their scene.
        const shown = clips.map((_, k) => (k ? glide(seg(pos, k - BLEND, k + BLEND)) : 1));
        clips.forEach((c, k) => {
          const covered = k + 1 < shown.length && shown[k + 1] >= 1;
          put(c, "visibility", shown[k] > 0 && !covered ? "inherit" : "hidden");
          put(c, "opacity", shown[k].toFixed(3));
          put(c, "transform", `scale(${lerp(1.05, 1, shown[k]).toFixed(4)})`);
          if (c.inert !== (k !== active)) c.inert = k !== active;
        });
        dithers.forEach((d, k) => {
          // Played (behind the playhead) is clear; still to play stays dithered.
          const cut = sweep(k) * 100;
          put(d, "clip-path", narrow ? `inset(${cut.toFixed(2)}% 0 0 0)` : `inset(0 0 0 ${cut.toFixed(2)}%)`);
        });
        blocks.forEach((b, k) => attr(b, "data-current", k === active ? "" : null));
        if (now && now.textContent !== CLIPS[active].name) now.textContent = CLIPS[active].name;
      },
    }),
    [writer],
  );

  return (
    <article
      ref={rootRef}
      id={anchorId}
      className="fs-scene fs-session"
      data-flagship={flagship.slug}
      data-tone="dark"
      aria-labelledby="fs-title-prodwb"
    >
      <SceneCopy
        project={project}
        number={3}
        onExplore={onExplore}
        className="fs-session__copy"
        title={
          <h3 id="fs-title-prodwb" className="fs-session__title">
            PRODWB
          </h3>
        }
      />
      <div className="fs-session__desk">
        <p className="fs-session__status" aria-hidden="true">
          <span className="fs-session__rec">Rec</span>
          <span>Session · prodwb.vercel.app</span>
          <span data-now>{CLIPS[0].name}</span>
        </p>
        <div className="fs-session__lanes" data-lanes aria-hidden="true">
          <div className="fs-session__lane fs-session__lane--clips">
            {CLIPS.map((clip) => (
              <span key={clip.name} className="fs-session__block" data-block>
                {clip.name}
              </span>
            ))}
          </div>
          {LANES.map((bars, k) => (
            <div key={k} className="fs-session__lane">
              {bars.map((w, j) => (
                <span key={j} style={{ width: `${w}%` }} />
              ))}
            </div>
          ))}
          <span className="fs-session__playhead" data-playhead />
        </div>
        <div className="fs-session__monitor" data-monitor>
          {CLIPS.map((clip) => (
            <button
              key={clip.name}
              type="button"
              className="fs-clip"
              data-clip
              aria-label={`Explore project, starting at: ${clip.name}`}
              onClick={(event) => onExplore(flagship.shots.indexOf(clip.shot), event.currentTarget)}
            >
              <Image src={clip.shot.src} alt={clip.shot.alt} width={clip.shot.width} height={clip.shot.height} sizes="(max-width: 767px) 92vw, 60vw" />
              <span className="fs-clip__dither" data-session-dither aria-hidden="true">
                <Image src={clip.dither} alt="" width={clip.shot.width} height={clip.shot.height} sizes="(max-width: 767px) 92vw, 60vw" />
              </span>
              <span className="fs-clip__name">{clip.name}</span>
            </button>
          ))}
          <span className="fs-session__scrub" data-scrub aria-hidden="true" />
        </div>
      </div>
    </article>
  );
}
