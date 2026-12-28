"use client";

import Image from "next/image";
import { useEffect, useImperativeHandle, useMemo, useRef, type CSSProperties, type Ref } from "react";
import type { Flagship, StepShot } from "@/data/flagships";
import { sceneShots } from "@/data/flagships";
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

/** Thickness of the phone: layers stacked behind its face. */
const DEPTH = [1, 2, 3, 4, 5, 6] as const;
/** Screens in the phone's one long page: the home page scrolled, then a screen per planner step. */
const HOME_SCREENS = 3;
/** Where the page starts scrolling, and where it slides on to each planner step, 0..1 of the scene. */
const SCROLL_FROM = 0.34;
const HOME_TO = 0.56;
const TURNS = [
  [0.56, 0.68],
  [0.71, 0.83],
  [0.86, 0.97],
] as const;

/**
 * McCann Window & Exteriors, "Through the Window": the sashes open, the phone behind them
 * comes out into the room as a solid object, and from there the scroll moves the page on it, from
 * the real home page through the planner while the step list ticks along.
 */
export function ThroughWindow({ flagship, project, onExplore, anchorId, ref }: Props) {
  const steps: readonly StepShot[] = flagship.preview.kind === "steps" ? flagship.preview.steps : [];
  const tall = flagship.preview.kind === "steps" ? flagship.preview.tall : null;
  const rootRef = useRef<HTMLElement>(null);
  const writer = useMemo(() => createWriter(), []);
  const geometry = useRef({ stops: [] as number[], narrow: false });
  const els = useRef<Record<"marker" | "view" | "phone" | "column" | "shadow" | "glare", HTMLElement | null> & { doors: HTMLElement[]; items: HTMLElement[] }>({
    marker: null,
    view: null,
    phone: null,
    column: null,
    shadow: null,
    glare: null,
    doors: [],
    items: [],
  });
  const current = useRef(0);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const items = Array.from(root.querySelectorAll<HTMLElement>("[data-window-step]"));
    const find = (name: string) => root.querySelector<HTMLElement>(`[data-${name}]`);
    els.current = {
      marker: find("marker"),
      view: find("view"),
      phone: find("phone"),
      column: find("column"),
      shadow: find("shadow"),
      glare: find("glare"),
      doors: Array.from(root.querySelectorAll<HTMLElement>("[data-door]")),
      items,
    };
    const measure = () => {
      const narrow = window.matchMedia("(max-width: 767px)").matches;
      geometry.current = {
        narrow,
        stops: items.map((item) => (narrow ? item.offsetLeft : item.offsetTop + item.offsetHeight / 2)),
      };
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(root);
    return () => ro.disconnect();
  }, []);

  useImperativeHandle(
    ref,
    (): SceneHandle => ({
      render(local, { reduce }) {
        const { put, attr } = writer;
        const { stops, narrow } = geometry.current;
        const { items, marker, view, phone, column, shadow, glare, doors } = els.current;
        if (reduce) {
          items.forEach((s) => attr(s, "data-current", null));
          [view, phone, column, ...doors].forEach((el) => put(el, "transform", ""));
          return;
        }
        // The sashes fold back into the reveal...
        const open = glide(seg(local, 0.03, 0.24));
        doors.forEach((d, k) => put(d, "transform", `rotateY(${((k ? -1 : 1) * 84 * open).toFixed(2)}deg)`));
        // ...and the phone comes out between them, turning as it does, then keeps turning slowly
        // while its page scrolls. Its full size is its layout size, so the screen stays sharp.
        const out = glide(seg(local, 0.1, 0.32));
        const turn = glide(seg(local, 0.32, 1));
        const ry = lerp(0, -24, out) + 40 * turn;
        put(
          phone,
          "transform",
          `translate3d(0,${lerp(2, 0, out).toFixed(2)}%,0) scale(${lerp(0.66, 1, out).toFixed(4)}) rotateX(${(5 * out - 2 * turn).toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`,
        );
        put(shadow, "opacity", out.toFixed(3));
        put(shadow, "transform", `translate3d(${(-ry * 0.5).toFixed(2)}%,0,0) scaleX(${lerp(0.7, 1, out).toFixed(3)})`);
        put(glare, "transform", `translate3d(${(ry * 2.2).toFixed(2)}%,0,0)`);
        // The page on the phone: down the home page, then on to each planner step.
        const last = items.length - 1;
        const pos = TURNS.reduce((sum, [a, b]) => sum + glide(seg(local, a, b)), 0);
        const screens = (HOME_SCREENS - 1) * glide(seg(local, SCROLL_FROM, HOME_TO)) + pos;
        put(column, "transform", `translate3d(0,${((-100 * screens) / (HOME_SCREENS + last)).toFixed(3)}%,0)`);
        const step = Math.min(last, Math.round(pos));
        current.current = step;
        items.forEach((s, k) => attr(s, "data-current", k === step ? "" : null));
        const i = Math.min(last - 1, Math.floor(pos));
        const f = pos - i;
        const at = stops.length ? stops[i] + (stops[i + 1] - stops[i]) * f : 0;
        put(marker, "transform", narrow ? `translate3d(${at.toFixed(1)}px,0,0)` : `translate3d(0,${at.toFixed(1)}px,0) translateY(-50%)`);
        // The garden beyond the glass drifts slightly, so the window reads as a window.
        put(view, "transform", `translate3d(0,${(-3 * local).toFixed(3)}%,0) scale(1.08)`);
      },
    }),
    [writer],
  );

  return (
    <article
      ref={rootRef}
      id={anchorId}
      className="fs-scene fs-window"
      data-flagship={flagship.slug}
      data-tone="light"
      aria-labelledby="fs-title-mccann"
    >
      <SceneCopy
        project={project}
        number={4}
        onExplore={onExplore}
        className="fs-window__copy"
        title={
          <h3 id="fs-title-mccann" className="fs-window__title">
            McCann Window <span>&amp; Exteriors</span>
          </h3>
        }
      />
      <div className="fs-window__frame">
        <div className="fs-window__opening" aria-hidden="true">
          <div className="fs-window__view" data-view>
            <Image
              src={sceneShots.mccann.desktop.src}
              alt=""
              width={sceneShots.mccann.desktop.width}
              height={sceneShots.mccann.desktop.height}
              sizes="(max-width: 767px) 100vw, 46vw"
            />
          </div>
        </div>
        <span className="fs-window__shadow" data-shadow aria-hidden="true" />
        <button
          type="button"
          className="fs-window__phone"
          data-phone
          aria-label="Explore project and tap through the planner"
          onClick={(event) =>
            onExplore(
              flagship.shots.findIndex((shot) => shot.src === steps[current.current]?.src),
              event.currentTarget,
            )
          }
        >
          {DEPTH.map((layer) => (
            <span key={layer} className="fs-window__depth" style={{ "--layer": layer } as CSSProperties} aria-hidden="true" />
          ))}
          <span className="fs-window__display">
            <span className="fs-window__column" data-column>
              {steps.map((step, k) => {
                const shot = k === 0 && tall ? tall : step;
                return (
                  <span key={step.src} className={k === 0 ? "fs-window__screen fs-window__screen--tall" : "fs-window__screen"}>
                    <Image src={shot.src} alt={shot.alt} width={shot.width} height={shot.height} sizes="(max-width: 767px) 60vw, 22vw" />
                  </span>
                );
              })}
            </span>
            <span className="fs-window__glare" data-glare aria-hidden="true" />
          </span>
        </button>
        {(["l", "r"] as const).map((side) => (
          <span key={side} className={`fs-window__door fs-window__door--${side}`} data-door aria-hidden="true" />
        ))}
      </div>
      <div className="fs-window__steps">
        <span className="fs-window__marker" data-marker aria-hidden="true" />
        <ol aria-label="The planner, step by step">
        {steps.map((step, k) => (
          <li key={step.step} data-window-step>
            <span className="fs-window__no">{k + 1}</span>
            <span className="fs-window__name">{step.step}</span>
          </li>
        ))}
        </ol>
      </div>
    </article>
  );
}
