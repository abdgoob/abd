"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { CSSProperties } from "react";
import { about, positioning } from "@/data/site";
import { getPrismTrackLength, type PrismBeats } from "@/components/ui/prism-timeline";
import { FlagshipStage } from "./flagships/FlagshipStage";
import { Archive } from "./flagships/Archive";

// three.js stays out of the initial bundle: the engine chunk loads after hydration, while the
// page loader is still up, and warms up behind it (see PageLoader's "work" task).
const PrismHeroScrollShowcase = dynamic(
  () => import("@/components/ui/prism-hero-scroll-showcase").then((mod) => mod.PrismHeroScrollShowcase),
  { ssr: false, loading: () => <ChapterPlaceholder /> },
);

type WorkChapterProps = {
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

/** The engine plays the opener, the Approach sheet and the portal; the projects follow in the DOM. */
const ENGINE_BEATS: Partial<PrismBeats> = { statement: 240 };
const NO_PRISM_ITEMS: never[] = [];
/** James CD Robbins' wall colour: the portal settles on it, and the first flagship scene starts on it. */
const PORTAL_EXIT = "#0f0c09";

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

export function WorkChapter({ whatsappUrl, indexHref = "#activity" }: WorkChapterProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const capability = useSyncExternalStore(subscribeCapability, getCapability, getServerCapability);
  const [failed, setFailed] = useState(false);

  const trackLength = getPrismTrackLength(0, 0, ENGINE_BEATS);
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
        // Without the engine (no WebGL, Save-Data or reduced motion) the opener and the Approach
        // sheet are still compositions: the rendered glass A over the word, then the statement.
        <div className="work-static" data-header-dark="">
          <div className="work-static__opener" data-static-opener>
            <p className="work-static__word" aria-hidden="true">
              Work
            </p>
            <span className="work-static__beam" aria-hidden="true" />
            <Image
              className="work-static__glass"
              src="/media/hero/glass-a.webp"
              alt=""
              width={579}
              height={532}
              sizes="(max-width: 767px) 70vw, 34vw"
            />
            <a className="work-static__skip" href={indexHref} data-focus-target>
              Skip to GitHub activity <span aria-hidden="true">↓</span>
            </a>
          </div>
          <div className="work-static__sheet" data-static-sheet>
            <p className="work-static__kicker">Approach</p>
            <p className="work-static__statement">
              {STATEMENT.map((line) => (
                <span key={line}>{line}</span>
              ))}
            </p>
            <p className="work-static__note">{positioning.supporting}</p>
          </div>
        </div>
      ) : (
        <div className="work-chapter__track" data-header-dark="">
          {/* Soft ink edge that rises over the hero; scrubbed by ScrollMotion. */}
          <div className="work-chapter__seam" aria-hidden="true" data-work-seam />
          <div className="work-chapter__veil" aria-hidden="true" data-work-veil />
          {mode === "engine" ? (
            <PrismHeroScrollShowcase
              heroWord="WORK"
              portalWord="FEATURED"
              projects={NO_PRISM_ITEMS}
              featured={NO_PRISM_ITEMS}
              beats={ENGINE_BEATS}
              exitColor={PORTAL_EXIT}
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
      <FlagshipStage whatsappUrl={whatsappUrl} />
      <Archive />
    </section>
  );
}
