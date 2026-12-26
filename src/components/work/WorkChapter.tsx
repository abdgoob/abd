"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { CSSProperties } from "react";
import type { Project } from "@/data/types";
import { about, positioning } from "@/data/site";
import { toPrismFeatures, toPrismProjects } from "@/data/showcase";
import { getPrismTrackLength } from "@/components/ui/prism-timeline";

// three.js stays out of the initial bundle: the engine chunk loads after hydration, while the
// page loader is still up, and warms up behind it (see PageLoader's "work" task).
const PrismHeroScrollShowcase = dynamic(
  () => import("@/components/ui/prism-hero-scroll-showcase").then((mod) => mod.PrismHeroScrollShowcase),
  { ssr: false, loading: () => <ChapterPlaceholder /> },
);

type WorkChapterProps = {
  items: readonly Project[];
  whatsappUrl: string | null;
  indexHref?: string;
};

type Capability = "pending" | "engine" | "static";

type ConnectionNavigator = Navigator & { connection?: { saveData?: boolean } };

function readCapability(): Capability {
  if (new URLSearchParams(window.location.search).has("webgl-off")) return "static";
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return "static";
  if ((navigator as ConnectionNavigator).connection?.saveData) return "static";
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2") ?? canvas.getContext("webgl");
    if (!gl) return "static";
    gl.getExtension("WEBGL_lose_context")?.loseContext();
  } catch {
    return "static";
  }
  return "engine";
}

let cachedCapability: Capability | null = null;
function subscribeCapability(callback: () => void) {
  const media = window.matchMedia("(prefers-reduced-motion: reduce)");
  const handle = () => {
    cachedCapability = null;
    callback();
  };
  media.addEventListener("change", handle);
  return () => media.removeEventListener("change", handle);
}
function getCapability() {
  cachedCapability ??= readCapability();
  return cachedCapability;
}
const getServerCapability = (): Capability => "pending";

const STATEMENT = about.title.split(/(?<=\.)\s+/);

/**
 * Tells the page loader how far the chapter's warm-up has got. The state is also left on
 * <body> so a listener that subscribes late still sees it.
 */
function reportWarm(value: number, state?: "ready" | "static") {
  if (state) document.body.dataset.workWarm = state;
  window.dispatchEvent(new CustomEvent("portfolio:work-progress", { detail: { value, state } }));
}

function ChapterPlaceholder() {
  return (
    <div className="work-chapter__stage" aria-hidden="true">
      <span className="work-chapter__word">Work</span>
    </div>
  );
}

export function WorkChapter({ items, whatsappUrl, indexHref = "#activity" }: WorkChapterProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const capability = useSyncExternalStore(subscribeCapability, getCapability, getServerCapability);
  const [failed, setFailed] = useState(false);

  const prismProjects = useMemo(() => toPrismProjects(items), [items]);
  const prismFeatures = useMemo(() => toPrismFeatures(items), [items]);
  const trackLength = getPrismTrackLength();
  const mode: Capability = failed ? "static" : capability;

  useEffect(() => {
    // Nothing to warm up without the engine: let the loader go on.
    if (mode === "static") reportWarm(1, "static");
  }, [mode]);

  useEffect(() => {
    // Track height changes when switching between the cinematic and static layouts.
    window.dispatchEvent(new CustomEvent("portfolio:layout-change"));
  }, [mode]);

  const handleFallback = useCallback(() => setFailed(true), []);
  const handleReady = useCallback(() => {
    window.dispatchEvent(new CustomEvent("portfolio:layout-change"));
  }, []);
  const handleWarmProgress = useCallback((value: number) => reportWarm(value), []);
  const handleWarm = useCallback(() => reportWarm(1, "ready"), []);

  const style = { "--psx-len": trackLength } as CSSProperties;

  return (
    <section
      id="selected-work"
      ref={sectionRef}
      className="work-chapter"
      data-mode={mode}
      data-anchor-flush={mode === "static" ? undefined : ""}
      style={style}
      aria-labelledby="work-chapter-title"
    >
      <h2 id="work-chapter-title" className="sr-only">Selected work</h2>
      {mode === "static" ? (
        <div className="work-chapter__static">
          <div className="section-heading">
            <p>Selected work</p>
            <p>{String(items.length).padStart(2, "0")} digital experiences</p>
          </div>
          <p className="work-chapter__statement">
            {STATEMENT.map((line) => (
              <span key={line}>{line}</span>
            ))}
          </p>
          <p className="work-chapter__note">{positioning.supporting}</p>
          {/* Without the cinematic stage, every project is still here: a plain, readable list. */}
          <ol className="work-chapter__list">
            {items.map((project, index) => (
              <li key={project.slug} data-work-item={project.slug}>
                <span className="work-chapter__index">{String(index + 1).padStart(2, "0")}</span>
                <div>
                  <h3>{project.compactTitle}</h3>
                  <p className="work-chapter__category">{project.category}</p>
                  <p>{project.shortDescription}</p>
                </div>
                {project.liveUrl ? (
                  <a href={project.liveUrl} target="_blank" rel="noopener noreferrer" data-project-live={project.slug}>
                    View live site <span aria-hidden="true">↗</span>
                  </a>
                ) : null}
              </li>
            ))}
          </ol>
          <a className="work-chapter__jump" href={indexHref} data-focus-target>
            GitHub activity <span aria-hidden="true">↓</span>
          </a>
        </div>
      ) : (
        <div className="work-chapter__track">
          {/* Soft ink edge that rises over the hero; scrubbed by ScrollMotion. */}
          <div className="work-chapter__seam" aria-hidden="true" data-work-seam />
          <div className="work-chapter__veil" aria-hidden="true" data-work-veil />
          {mode === "engine" ? (
            <PrismHeroScrollShowcase
              heroWord="WORK"
              portalWord="FEATURED"
              projects={prismProjects}
              featured={prismFeatures}
              statement={STATEMENT}
              statementNote={positioning.supporting}
              statementImage="/media/hero/glass-a.webp"
              skipHref={indexHref}
              contactHref={whatsappUrl}
              onFallback={handleFallback}
              onReady={handleReady}
              onWarmProgress={handleWarmProgress}
              onWarm={handleWarm}
            />
          ) : (
            <ChapterPlaceholder />
          )}
        </div>
      )}
    </section>
  );
}
