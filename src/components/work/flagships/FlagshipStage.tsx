"use client";

import "./flagships.css";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import { flagships, type FlagshipSlug } from "@/data/flagships";
import { projects } from "@/data/projects";
import type { Project } from "@/data/types";
import { ChapterIndex, type IndexTarget } from "./ChapterIndex";
import { ProjectDialog, type DialogRequest } from "./ProjectDialog";
import type { ExploreHandler } from "./SceneCopy";
import { Exhibition } from "./scenes/Exhibition";
import { OrderRail } from "./scenes/OrderRail";
import { Session } from "./scenes/Session";
import { ThroughWindow } from "./scenes/ThroughWindow";
import {
  SEGMENTS,
  TRACK_LEN,
  clamp01,
  createWriter,
  easeInOut,
  seg,
  segmentAt,
  segmentSpan,
  type SceneCtx,
  type SceneHandle,
} from "./stage-loop";

type Motion = "full" | "reduce";

const SLUGS = flagships.map((f) => f.slug);
const sceneIndex = (id: string) => SLUGS.indexOf(id as FlagshipSlug);
/** Accent the refraction line narrows to as it hands over to each scene. */
const LINE_TO = { crav: "#ee2217", prodwb: "#cf3543", mccann: "#d66a2c" } as const;

const REDUCE = "(prefers-reduced-motion: reduce)";
const NARROW = "(max-width: 767px)";
function subscribeMotion(callback: () => void) {
  const media = window.matchMedia(REDUCE);
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
}
const getMotion = (): Motion => (window.matchMedia(REDUCE).matches ? "reduce" : "full");
const getServerMotion = (): Motion => "full";

const projectFor = (slug: FlagshipSlug) => projects.find((p) => p.slug === slug) as Project;
const WORK_HASH = /^#work\/([a-z-]+)$/;

/**
 * The four flagship scenes on one pinned stage. A single scroll loop maps progress through the
 * track to the scene in view and to the transitions between them; with reduced motion the
 * stage unpins and each scene is laid out as a still, one after another.
 */
export function FlagshipStage({ whatsappUrl }: { whatsappUrl: string | null }) {
  const motion = useSyncExternalStore(subscribeMotion, getMotion, getServerMotion);
  const rootRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const jamesRef = useRef<SceneHandle>(null);
  const cravRef = useRef<SceneHandle>(null);
  const prodwbRef = useRef<SceneHandle>(null);
  const mccannRef = useRef<SceneHandle>(null);
  const [request, setRequest] = useState<DialogRequest | null>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const lastSlug = useRef<FlagshipSlug | null>(null);

  /** Scrolls the page to a point inside a scene (0..1). */
  const seek = useCallback((slug: FlagshipSlug, local: number, immediate = false) => {
    const scene = document.querySelector<HTMLElement>(`[data-flagship="${slug}"]`);
    const anchor = document.getElementById(`work-${slug}`);
    const target = rootRef.current?.dataset.motion === "reduce" ? scene : anchor;
    if (!target) return;
    const rect = target.getBoundingClientRect();
    const into = target === anchor ? rect.height * clamp01(local) : 0;
    window.dispatchEvent(
      new CustomEvent("portfolio:scroll-to", { detail: { top: Math.round(rect.top + window.scrollY + into), immediate } }),
    );
  }, []);

  const jump = useCallback(
    (target: IndexTarget) => {
      if (target !== "archive") {
        seek(target, 0.02);
        return;
      }
      const archive = document.getElementById("work-archive");
      const header = document.querySelector<HTMLElement>("[data-site-header]");
      if (!archive) return;
      const top = archive.getBoundingClientRect().top + window.scrollY - (header?.offsetHeight ?? 72);
      window.dispatchEvent(new CustomEvent("portfolio:scroll-to", { detail: { top: Math.max(0, Math.round(top)) } }));
    },
    [seek],
  );

  const explorers = useMemo(() => {
    const make =
      (slug: FlagshipSlug): ExploreHandler =>
      (shot, opener) => {
        openerRef.current = opener;
        lastSlug.current = slug;
        setRequest({ slug, shot: shot !== undefined && shot >= 0 ? shot : undefined });
        window.history.replaceState(window.history.state, "", `#work/${slug}`);
      };
    return Object.fromEntries(SLUGS.map((s) => [s, make(s)])) as Record<FlagshipSlug, ExploreHandler>;
  }, []);

  const closeDialog = useCallback(() => {
    setRequest(null);
    if (WORK_HASH.test(window.location.hash)) {
      window.history.replaceState(window.history.state, "", `${window.location.pathname}${window.location.search}`);
    }
  }, []);

  const restoreFocus = useCallback(() => {
    const opener =
      openerRef.current?.isConnected
        ? openerRef.current
        : document.querySelector<HTMLElement>(`[data-flagship="${lastSlug.current}"] [data-flagship-explore]`);
    opener?.focus({ preventScroll: true });
    openerRef.current = null;
  }, []);

  // A shared #work/<slug> link opens that project over its own scene.
  useEffect(() => {
    const openFromHash = () => {
      const match = WORK_HASH.exec(window.location.hash);
      const slug = match && SLUGS.find((s) => s === match[1]);
      if (!slug) return;
      seek(slug, 0.5, true);
      openerRef.current = null;
      lastSlug.current = slug;
      setRequest({ slug });
    };
    const onPop = () => {
      if (!WORK_HASH.test(window.location.hash)) setRequest(null);
    };
    if (document.body.dataset.experienceReady === "true") openFromHash();
    else window.addEventListener("portfolio:loader-complete", openFromHash, { once: true });
    window.addEventListener("hashchange", openFromHash);
    window.addEventListener("popstate", onPop);
    return () => {
      window.removeEventListener("portfolio:loader-complete", openFromHash);
      window.removeEventListener("hashchange", openFromHash);
      window.removeEventListener("popstate", onPop);
    };
  }, [seek]);

  // The scroll loop.
  useEffect(() => {
    const root = rootRef.current;
    const stage = stageRef.current;
    if (!root || !stage) return;
    const reduce = motion === "reduce";
    const handles = [jamesRef, cravRef, prodwbRef, mccannRef];
    const scenes = Array.from(stage.querySelectorAll<HTMLElement>("[data-flagship]"));
    const line = stage.querySelector<HTMLElement>("[data-refraction]");
    const paneWrap = stage.querySelector<HTMLElement>("[data-panes]");
    const panes = Array.from(stage.querySelectorAll<HTMLElement>("[data-pane]"));
    const indexItems = Array.from(stage.querySelectorAll<HTMLElement>("[data-index-item]"));
    const count = stage.querySelector<HTMLElement>("[data-index-count]");
    const bar = stage.querySelector<HTMLElement>("[data-index-progress]");
    const header = document.querySelector<HTMLElement>("[data-site-header]");
    const narrowQuery = window.matchMedia(NARROW);
    const { put, attr } = createWriter();
    const ctx: SceneCtx = { narrow: narrowQuery.matches, reduce };

    // Page positions are measured here (on mount, resize and layout changes), so the scroll
    // path itself never reads layout after writing styles.
    let top = 0;
    let bottom = 0;
    let span = 1;
    let width = 1;
    let probeY = 36;
    let darkRegions: [number, number][] = [];
    let sceneBounds: [number, number][] = [];
    const bounds = (el: Element): [number, number] => {
      const r = el.getBoundingClientRect();
      return [r.top + window.scrollY, r.bottom + window.scrollY];
    };
    const measure = () => {
      [top, bottom] = bounds(root);
      span = Math.max(1, root.offsetHeight - stage.offsetHeight);
      width = stage.clientWidth;
      probeY = (header?.offsetHeight ?? 72) * 0.5;
      ctx.narrow = narrowQuery.matches;
      darkRegions = Array.from(document.querySelectorAll("[data-header-dark]"), bounds);
      sceneBounds = reduce ? scenes.map(bounds) : [];
    };

    // Images of the scene in view and the next one are fetched and decoded ahead, so a scene's
    // first frame on screen never waits on a decode.
    const warmed = new Set<number>();
    const warm = (k: number) => {
      if (k < 0 || k >= scenes.length || warmed.has(k)) return;
      warmed.add(k);
      scenes[k].querySelectorAll("img").forEach((img) => {
        img.loading = "eager";
        const decode = () => void img.decode().catch(() => {});
        if (img.complete) decode();
        else img.addEventListener("load", decode, { once: true });
      });
    };

    let current = 0;
    const setCurrent = (k: number) => {
      current = k;
      warm(k);
      warm(k + 1);
      scenes.forEach((el, i) => attr(el, "data-active", i === k ? "true" : "false"));
      indexItems.forEach((el) => attr(el, "aria-current", el.dataset.indexItem === SLUGS[k] ? "step" : null));
      const label = String(k + 1).padStart(2, "0");
      if (count && count.textContent !== label) count.textContent = label;
      attr(stage, "data-tone", flagships[k].tone);
    };

    // The header over the chapter: the engine's track and the static intro are dark throughout,
    // and over the stage the scene in view decides. Outside them the tone is released.
    let ownTone = false;
    const syncTone = () => {
      const html = document.documentElement;
      const y = window.scrollY + probeY;
      const under = ([a, b]: [number, number]) => a <= y && b > y;
      let dark: boolean | null = null;
      if (under([top, bottom])) {
        dark = reduce ? sceneAtProbe(y) === "dark" : flagships[current].tone === "dark";
      } else if (darkRegions.some(under)) {
        dark = true;
      }
      if (dark === null) {
        if (ownTone && html.dataset.headerTone === "invert") delete html.dataset.headerTone;
        ownTone = false;
        return;
      }
      ownTone = true;
      if (dark && html.dataset.headerTone !== "invert") html.dataset.headerTone = "invert";
      if (!dark && html.dataset.headerTone === "invert") delete html.dataset.headerTone;
    };
    const sceneAtProbe = (y: number) => {
      const k = sceneBounds.findIndex(([a, b]) => a <= y && b > y);
      return k < 0 ? "light" : scenes[k].dataset.tone;
    };

    const renderFull = (p: number) => {
      const { index, local } = segmentAt(p);
      const s = SEGMENTS[index];
      const x = p * TRACK_LEN;
      const tOf = (id: string) => {
        const { at, len } = segmentSpan(id);
        return clamp01((x - at) / len);
      };
      let prev = -1;
      let next = -1;
      let k: number;
      if (s.kind === "scene") k = sceneIndex(s.id);
      else if (s.id === "exit") k = SLUGS.length - 1;
      else {
        prev = sceneIndex(SEGMENTS[index - 1].id);
        next = sceneIndex(SEGMENTS[index + 1].id);
        k = local < 0.5 ? prev : next;
      }
      if (k !== current || !scenes[k].hasAttribute("data-active")) setCurrent(k);
      scenes.forEach((el, i) => {
        const shown = i === k || i === prev || i === next;
        put(el, "visibility", shown ? "visible" : "hidden");
        if (el.inert !== (i !== k)) el.inert = i !== k;
      });

      if (prev >= 0) {
        handles[prev].current?.render(1, ctx);
        handles[next].current?.render(0, ctx);
        handles[next].current?.enter?.(local, ctx);
      } else {
        handles[k].current?.render(s.id === "exit" ? 1 : local, ctx);
      }

      // James -> CRAV: daylight follows the refraction line across the black wall.
      const a = tOf("to-crav");
      const sweep = easeInOut(a);
      put(scenes[1], "clip-path", a > 0 && a < 1 ? `inset(0 ${((1 - sweep) * 100).toFixed(2)}% 0 0)` : "");
      // CRAV -> PRODWB: a hard cut on the beat; only the red playhead moves through it.
      const b = tOf("to-prodwb");
      put(scenes[2], "opacity", b > 0 && b < 1 ? seg(b, 0.48, 0.52).toFixed(3) : "");
      // PRODWB -> McCann: the dark session opens like window panes along the mullions.
      const c = tOf("to-mccann-window");
      const panesOn = c > 0 && c < 1;
      put(paneWrap, "visibility", panesOn ? "visible" : "hidden");
      put(paneWrap, "opacity", panesOn ? seg(c, 0, 0.16).toFixed(3) : "0");
      const open = easeInOut(seg(c, 0.3, 1));
      panes.forEach((pane, i) => {
        const dx = i % 2 === 0 ? -1 : 1;
        const dy = i < 2 ? -1 : 1;
        put(pane, "transform", panesOn ? `translate3d(${(dx * open * 101).toFixed(2)}%,${(dy * open * 101).toFixed(2)}%,0)` : "");
      });

      // The refraction line, owned by whichever handover is under way.
      if (a > 0 && a < 1) {
        put(line, "--to", LINE_TO.crav);
        put(line, "--narrow", seg(a, 0.25, 0.85).toFixed(3));
        put(line, "opacity", Math.min(seg(a, 0, 0.06), 1 - seg(a, 0.94, 1)).toFixed(3));
        put(line, "transform", `translate3d(${(sweep * width).toFixed(1)}px,0,0)`);
      } else if (b > 0 && b < 1) {
        put(line, "--to", LINE_TO.prodwb);
        put(line, "--narrow", "1");
        put(line, "opacity", Math.min(seg(b, 0, 0.08), 1 - seg(b, 0.92, 1)).toFixed(3));
        put(line, "transform", `translate3d(${(b * width).toFixed(1)}px,0,0)`);
      } else if (panesOn) {
        put(line, "--to", LINE_TO.mccann);
        put(line, "--narrow", seg(c, 0.1, 0.4).toFixed(3));
        put(line, "opacity", (1 - seg(c, 0.7, 0.95)).toFixed(3));
        put(line, "transform", `translate3d(${(width / 2).toFixed(1)}px,0,0) scaleY(${easeInOut(seg(c, 0.04, 0.34)).toFixed(4)})`);
      } else {
        put(line, "opacity", "0");
      }

      put(bar, "transform", `scaleX(${p.toFixed(4)})`);
    };

    const renderReduced = () => {
      scenes.forEach((el, i) => {
        put(el, "visibility", "");
        put(el, "clip-path", "");
        put(el, "opacity", "");
        el.inert = false;
        handles[i].current?.render(1, ctx);
      });
      put(paneWrap, "visibility", "hidden");
      put(line, "opacity", "0");
    };
    const trackReduced = () => {
      // Which scene the reader is in, for the index.
      let k = 0;
      const mid = window.scrollY + window.innerHeight * 0.5;
      sceneBounds.forEach(([a], i) => {
        if (a <= mid) k = i;
      });
      if (k !== current || !scenes[k].hasAttribute("data-active")) setCurrent(k);
    };

    let raf = 0;
    let near = false;
    let pSmooth = -1;
    let last = 0;
    const progress = () => clamp01((window.scrollY - top) / span);
    const frame = (now: number) => {
      raf = 0;
      const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
      last = now;
      const pT = progress();
      // Exponential smoothing, the same at 60 or 120 Hz; long jumps (the index, deep links) land at once.
      pSmooth = pSmooth < 0 || Math.abs(pT - pSmooth) > 0.3 ? pT : pSmooth + (pT - pSmooth) * (1 - Math.exp(-7 * dt));
      if (Math.abs(pT - pSmooth) < 0.00005) pSmooth = pT;
      renderFull(pSmooth);
      syncTone();
      if (near && pSmooth !== pT) raf = requestAnimationFrame(frame);
    };
    const wake = () => {
      if (raf || !near || reduce) return;
      last = 0;
      raf = requestAnimationFrame(frame);
    };

    const io = new IntersectionObserver(
      ([entry]) => {
        near = entry.isIntersecting;
        if (near) {
          warm(current);
          warm(current + 1);
          measure();
          // Reduced motion never runs the pinned render: it would hide every scene but one.
          if (reduce) trackReduced();
          else wake();
        }
        syncTone();
      },
      { rootMargin: "25% 0px" },
    );

    const onScroll = () => {
      if (reduce) trackReduced();
      else wake();
      syncTone();
    };
    const onResize = () => {
      measure();
      pSmooth = -1;
      if (reduce) renderReduced();
      else {
        renderFull(progress());
        wake();
      }
      syncTone();
    };

    measure();
    if (reduce) {
      renderReduced();
      trackReduced();
    } else {
      setCurrent(0);
      renderFull(progress());
    }
    io.observe(root);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    window.addEventListener("portfolio:layout-change", onResize);
    narrowQuery.addEventListener("change", onResize);
    const ro = new ResizeObserver(onResize);
    ro.observe(root);
    syncTone();

    return () => {
      if (raf) cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("portfolio:layout-change", onResize);
      narrowQuery.removeEventListener("change", onResize);
      if (ownTone && document.documentElement.dataset.headerTone === "invert") delete document.documentElement.dataset.headerTone;
    };
  }, [motion]);

  const style = { "--len": TRACK_LEN } as CSSProperties;
  const full = motion === "full";
  const props = (slug: FlagshipSlug) => ({
    flagship: flagships[sceneIndex(slug)],
    project: projectFor(slug),
    onExplore: explorers[slug],
    anchorId: full ? undefined : `work-${slug}`,
  });

  return (
    <>
      <div ref={rootRef} className="flagships" data-flagships data-motion={motion} style={style}>
        {full
          ? SEGMENTS.filter((s) => s.kind === "scene").map((s) => {
              const { at, len } = segmentSpan(s.id);
              return (
                <span
                  key={s.id}
                  id={`work-${s.id}`}
                  className="flagships__anchor"
                  data-anchor-flush=""
                  aria-hidden="true"
                  style={{ "--at": at, "--seg": len } as CSSProperties}
                />
              );
            })
          : null}
        <div ref={stageRef} className="flagships__stage" data-tone="dark">
          <Exhibition {...props("james-robbins")} ref={jamesRef} />
          <OrderRail {...props("crav")} ref={cravRef} onSeek={(local) => seek("crav", local)} />
          <Session {...props("prodwb")} ref={prodwbRef} />
          <ThroughWindow {...props("mccann-window")} ref={mccannRef} />
          <div className="fs-panes" data-panes aria-hidden="true">
            {[0, 1, 2, 3].map((i) => (
              <span key={i} className={`fs-pane fs-pane--${i}`} data-pane />
            ))}
          </div>
          <span className="fs-line" data-refraction aria-hidden="true">
            <span className="fs-line__spectrum" />
            <span className="fs-line__accent" />
          </span>
          <ChapterIndex onJump={jump} />
        </div>
      </div>
      <ProjectDialog request={request} whatsappUrl={whatsappUrl} onClose={closeDialog} onClosed={restoreFocus} />
    </>
  );
}
