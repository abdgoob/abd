"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { memo, useEffect, useRef, useState, useSyncExternalStore } from "react";

const HalftoneReveal = dynamic(
  () => import("@/components/HalftoneReveal/HalftoneReveal"),
  { ssr: false },
);

const interactionQuery =
  "(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)";

let supportsWebgl2: boolean | undefined;

function hasWebgl2Support() {
  if (supportsWebgl2 !== undefined) return supportsWebgl2;

  const canvas = document.createElement("canvas");
  const context = canvas.getContext("webgl2");
  supportsWebgl2 = Boolean(context);
  context?.getExtension("WEBGL_lose_context")?.loseContext();
  return supportsWebgl2;
}

function subscribeToInteractionCapability(callback: () => void) {
  const media = window.matchMedia(interactionQuery);
  media.addEventListener("change", callback);
  window.addEventListener("popstate", callback);

  return () => {
    media.removeEventListener("change", callback);
    window.removeEventListener("popstate", callback);
  };
}

function getInteractionCapability() {
  const webglDisabled = new URLSearchParams(window.location.search).has("webgl-off");
  return !webglDisabled && window.matchMedia(interactionQuery).matches && hasWebgl2Support();
}

type ProjectHalftoneMediaProps = {
  src: string;
  alt: string;
  width: number;
  height: number;
  sizes: string;
  priority?: boolean;
};

function ProjectHalftoneMediaComponent({
  src,
  alt,
  width,
  height,
  sizes,
  priority = false,
}: ProjectHalftoneMediaProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [isEngaged, setIsEngaged] = useState(false);
  const canUseHalftone = useSyncExternalStore(
    subscribeToInteractionCapability,
    getInteractionCapability,
    () => false,
  );

  // The WebGL halftone exists only while its cover is in use: the pointer is over the
  // project row (or focus is inside it). It is released shortly after, once the cover has
  // faded out, so idle covers never hold a GPU context or render frames while scrolling.
  useEffect(() => {
    const root = rootRef.current;
    if (!root || !canUseHalftone) return;
    const host = root.closest<HTMLElement>("[data-project-row]") ?? root;
    let releaseTimer = 0;
    let engageTimer = 0;

    const engageNow = () => {
      window.clearTimeout(releaseTimer);
      window.clearTimeout(engageTimer);
      setIsEngaged(true);
    };
    // A short dwell, so rows sliding under a resting pointer mid-scroll never spin up a
    // context; the plain cover image shows meanwhile.
    const engage = () => {
      window.clearTimeout(releaseTimer);
      window.clearTimeout(engageTimer);
      engageTimer = window.setTimeout(engageNow, 220);
    };
    const release = () => {
      window.clearTimeout(engageTimer);
      window.clearTimeout(releaseTimer);
      releaseTimer = window.setTimeout(() => {
        if (!host.matches(":hover") && !host.contains(document.activeElement)) setIsEngaged(false);
      }, 900);
    };
    const releaseOnBlur = (event: FocusEvent) => {
      if (!host.contains(event.relatedTarget as Node | null)) release();
    };

    host.addEventListener("pointerenter", engage);
    host.addEventListener("pointerleave", release);
    host.addEventListener("focusin", engageNow);
    host.addEventListener("focusout", releaseOnBlur);
    return () => {
      window.clearTimeout(releaseTimer);
      window.clearTimeout(engageTimer);
      host.removeEventListener("pointerenter", engage);
      host.removeEventListener("pointerleave", release);
      host.removeEventListener("focusin", engageNow);
      host.removeEventListener("focusout", releaseOnBlur);
    };
  }, [canUseHalftone]);

  const showHalftone = canUseHalftone && isEngaged;

  return (
    <div
      ref={rootRef}
      className="project-halftone"
      data-project-halftone
      data-halftone-state={showHalftone ? "active" : "fallback"}
    >
      <Image
        className="project-halftone__fallback"
        src={src}
        alt={alt}
        width={width}
        height={height}
        sizes={sizes}
        priority={priority}
      />
      {showHalftone ? (
        <div className="project-halftone__effect">
          <HalftoneReveal
            src={src}
            inkColor="#141414"
            paperColor="#fff7e6"
            mode="mono"
            dotDensity={71}
            angle={45}
            revealRadius={0.4}
            dotSize={1}
            shape="circle"
            contrast={1.15}
            invert={false}
            edge={0.8}
            follow={0.37}
            idleReveal={0}
            trigger="hover"
            borderRadius="inherit"
            style={undefined}
          />
        </div>
      ) : null}
    </div>
  );
}

export const ProjectHalftoneMedia = memo(ProjectHalftoneMediaComponent);
