"use client";

import Image from "next/image";
import { useEffect, useImperativeHandle, useMemo, useRef, type Ref } from "react";
import type { Flagship, StepShot } from "@/data/flagships";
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

/**
 * McCann Window & Exteriors, "Through the Window": a four-pane window with the real planner on a
 * phone at its centre, stepping screen by screen while the step list ticks along beside it.
 */
export function ThroughWindow({ flagship, project, onExplore, anchorId, ref }: Props) {
  const steps: readonly StepShot[] = flagship.preview.kind === "steps" ? flagship.preview.steps : [];
  const rootRef = useRef<HTMLElement>(null);
  const writer = useMemo(() => createWriter(), []);
  const geometry = useRef({ stops: [] as number[], narrow: false });
  const els = useRef<{ screens: HTMLElement[]; items: HTMLElement[]; marker: HTMLElement | null; view: HTMLElement | null }>({
    screens: [],
    items: [],
    marker: null,
    view: null,
  });
  const current = useRef(0);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const items = Array.from(root.querySelectorAll<HTMLElement>("[data-window-step]"));
    els.current = {
      screens: Array.from(root.querySelectorAll<HTMLElement>("[data-screen]")),
      items,
      marker: root.querySelector<HTMLElement>("[data-marker]"),
      view: root.querySelector<HTMLElement>("[data-view]"),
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
        const { screens, items, marker, view } = els.current;
        if (reduce) {
          screens.forEach((s) => put(s, "opacity", ""));
          items.forEach((s) => attr(s, "data-current", null));
          put(view, "transform", "");
          return;
        }
        const last = screens.length - 1;
        // Holds on each screen, with a quick cross-fade between them.
        const pos = seg(local, 0.06, 0.94) * last;
        screens.forEach((s, k) => put(s, "opacity", clamp01(1 - Math.max(0, Math.abs(pos - k) - 0.42) / 0.16).toFixed(3)));
        const step = Math.min(last, Math.round(pos));
        current.current = step;
        items.forEach((s, k) => attr(s, "data-current", k === step ? "" : null));
        const i = Math.min(last - 1, Math.floor(pos));
        const f = easeInOut(clamp01((pos - i - 0.3) / 0.4));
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
        <div className="fs-window__view" data-view aria-hidden="true">
          <Image
            src={sceneShots.mccann.desktop.src}
            alt=""
            width={sceneShots.mccann.desktop.width}
            height={sceneShots.mccann.desktop.height}
            sizes="(max-width: 767px) 100vw, 46vw"
          />
        </div>
        <span className="fs-window__mullion fs-window__mullion--v" aria-hidden="true" />
        <span className="fs-window__mullion fs-window__mullion--h" aria-hidden="true" />
        <button
          type="button"
          className="fs-window__phone"
          aria-label="Explore project and tap through the planner"
          onClick={(event) =>
            onExplore(
              flagship.shots.findIndex((shot) => shot.src === steps[current.current]?.src),
              event.currentTarget,
            )
          }
        >
          {steps.map((step, k) => (
            <span key={step.src} className="fs-window__screen" data-screen style={k ? { opacity: 0 } : undefined}>
              <Image src={step.src} alt={step.alt} width={step.width} height={step.height} sizes="(max-width: 767px) 50vw, 18vw" />
            </span>
          ))}
        </button>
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
