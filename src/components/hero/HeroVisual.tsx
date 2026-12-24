"use client";

import { useEffect, useRef } from "react";
import { getGsap } from "@/lib/gsap";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { GLASS_HANDOFF_VH, GLASS_LIFT_END, HERO_PARALLAX } from "@/components/hero/hero-motion";
import type { GlassBox, GlassEngine, GlassFrame } from "@/components/hero/glass-a-engine";

type ConnectionNavigator = Navigator & { connection?: { saveData?: boolean } };
type PosterWindow = Window & { __heroGlassPoster?: (bleed: number) => string | null };

/** The engine gets this long to load before the intro falls back to the still poster. */
const ENGINE_TIMEOUT_MS = 2500;
/** From the loader into the slot: the A arcs toward the viewer on the way. */
const LANDING_S = 2.3;
const TURN = Math.PI * 2;
/**
 * In the loader the A makes one slow, full turn in step with the countdown, so it faces front
 * again as the count reaches zero. It is steered by its speed rather than placed: it follows the
 * countdown, never stops while the count waits on loading (it keeps a slow drift, fading out as
 * the count ends), and is never spun faster than SPIN_MAX. Whatever is left of the turn when the
 * count ends, it finishes on the way into the name.
 */
const SPIN_DRIFT = 0.5; // rad/s
const SPIN_MAX = 3.2; // rad/s
const SPIN_GAIN = 2; // how firmly it follows its goal (1/s)
const SPIN_RESPONSE = 6; // how quickly its speed changes (1/s); with the gain, barely overshoots
/** Studio light in the loader: closer to the night ambience of its dark room than the paper. */
const LOADER_NIGHT = 0.6;

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
const smooth = (value: number) => {
  const t = clamp01(value);
  return t * t * (3 - 2 * t);
};

function canUseWebgl() {
  const params = new URLSearchParams(window.location.search);
  // ?webgl-off disables all WebGL; ?glass-off only the hero's (both are for testing).
  if (params.has("webgl-off") || params.has("glass-off")) return false;
  try {
    const probe = document.createElement("canvas");
    const gl = probe.getContext("webgl2") ?? probe.getContext("webgl");
    if (!gl) return false;
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return true;
  } catch {
    return false;
  }
}

/**
 * The hero's glass A and its motion layer.
 *
 * The letter renders in WebGL on a transparent canvas that lives inside the hero, so it
 * scrolls with the page and sits beneath the avatar. Once the A has lifted clear of the word,
 * the canvas moves to a fixed layer above the page and the A flies to the work chapter's
 * opener pose, where the chapter's own glass A takes over. Without WebGL, with reduced motion
 * or with Save-Data, a pre-rendered poster of the same letter stands in.
 *
 * While the page loader is up, the same A stands in the loader's prism (above it, in the fixed
 * layer), taking over from the loader's still render of it and turning once, slowly, in step with
 * the countdown. The still stays fully visible until the live A is drawn over it, on the same
 * clock, so the letter never blinks out. When loading is done it lands in its slot in the name.
 */
export function HeroVisual() {
  const rootRef = useRef<HTMLDivElement>(null);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    const root = rootRef.current;
    const hero = root?.closest<HTMLElement>("[data-hero]");
    const slot = hero?.querySelector<HTMLElement>("[data-hero-glass-box]");
    if (!root || !hero || !slot) return;

    const { gsap } = getGsap();
    const poster = hero.querySelector<HTMLElement>("[data-hero-glass-poster]");
    const avatarShift = hero.querySelector<HTMLElement>("[data-hero-avatar-parallax]");
    const grounds = Array.from(hero.querySelectorAll<HTMLElement>("[data-hero-glass-ground]"));
    const loaderEl = document.querySelector<HTMLElement>(".page-loader");
    const loaderBox = loaderEl?.querySelector<HTMLElement>("[data-loader-glass-box]") ?? null;
    const loaderPoster = loaderEl?.querySelector<HTMLElement>("[data-loader-poster]") ?? null;
    // The refraction is written here, not on the loader itself: restyling the loader would
    // disturb its own (compositor) exit animation every frame.
    const loaderPrism = loaderEl?.querySelector<HTMLElement>(".page-loader__prism") ?? null;
    const saveData = Boolean((navigator as ConnectionNavigator).connection?.saveData);
    const staticMode = reducedMotion || saveData || !canUseWebgl();

    let unmounted = false;
    let readyCommitted = false;
    let engine: GlassEngine | null = null;
    let introStarted = false;
    const intro = { value: 0 };
    // value: 1 in the loader, 0 in the slot. spin: extra turn. appear: fade-in over the still.
    const stage = { value: 0, spin: 0, appear: 1 };
    let inLoader = false;
    // Countdown progress (0..1) when the live A took over: its turn spans the rest of the count.
    let turnFrom = -1;
    let spinSpeed = 0;
    // Where the turn ends once loading is done (a whole number of turns), or -1 before that.
    let landingTarget = -1;
    let refractionWritten = "";
    let posterWritten = "";
    let fadeWritten = "";
    // The live A fades in over the still only once the GPU has finished drawing it (see settled).
    let gpuSettled: (() => boolean) | null = null;
    let warmSince = 0;
    let appearing = false;
    const cleanups: Array<() => void> = [];

    root.dataset.motionProfile = staticMode ? "static" : "animated";
    hero.dataset.heroAccents = reducedMotion ? "on" : "off";

    const commitReady = (state: "ready" | "fallback") => {
      if (readyCommitted || unmounted) return;
      readyCommitted = true;
      root.dataset.heroVisualState = state;
      window.dispatchEvent(new CustomEvent("portfolio:hero-visual-ready"));
    };

    // ---- Poster (still fallback) -------------------------------------------------------------
    let posterIntroPlayed = false;
    const playPosterIntro = () => {
      if (posterIntroPlayed || !poster) return;
      posterIntroPlayed = true;
      hero.dataset.heroGlass = "poster";
      if (reducedMotion) return;
      gsap.fromTo(
        poster,
        { opacity: 0, rotationY: -72, yPercent: 16, transformPerspective: 900 },
        { opacity: 1, rotationY: 0, yPercent: 0, duration: 1.3, ease: "expo.out", clearProps: "transform,opacity" },
      );
    };
    const showPoster = (state: "ready" | "fallback") => {
      hero.dataset.heroGlass = reducedMotion ? "poster" : "poster-pending";
      document.fonts.ready.then(() => commitReady(state)).catch(() => commitReady("fallback"));
      if (introStarted) playPosterIntro();
    };

    const startIntro = () => {
      if (introStarted) return;
      introStarted = true;
      if (inLoader) {
        // Land: finish the turn (all of it, if there was no time for it in the loader), carrying
        // on at its current speed, and settle to rest in the slot.
        inLoader = false;
        // (If the live A had not taken over yet, it does so now, quickly, before the loader goes.)
        beginAppear(0.3);
        landingTarget = TURN * Math.max(1, Math.round(stage.spin / TURN));
        gsap.to(stage, {
          value: 0,
          duration: LANDING_S,
          ease: "power2.inOut",
          onUpdate: markDirty,
          onComplete: () => {
            delete overlay.dataset.stage;
            markDirty();
          },
        });
        return;
      }
      if (engine) gsap.to(intro, { value: 1, duration: 1.45, ease: "expo.out", onUpdate: markDirty });
      else if (hero.dataset.heroGlass === "poster-pending") playPosterIntro();
    };

    const onPhase = (event: Event) => {
      const phase = (event as CustomEvent<{ phase?: string }>).detail?.phase;
      if (phase === "glass") startIntro();
      if (phase === "support" || phase === "complete") hero.dataset.heroAccents = "on";
      if (phase === "complete") startIntro();
    };
    window.addEventListener("portfolio:hero-intro-phase", onPhase);
    cleanups.push(() => window.removeEventListener("portfolio:hero-intro-phase", onPhase));

    if (staticMode) {
      root.dataset.pointerState = "disabled";
      showPoster("ready");
      return () => {
        unmounted = true;
        cleanups.forEach((fn) => fn());
        delete hero.dataset.heroGlass;
        delete hero.dataset.heroAccents;
      };
    }

    // ---- Live glass ---------------------------------------------------------------------------
    hero.dataset.heroGlass = "pending";
    const canvas = document.createElement("canvas");
    canvas.className = "hero-glass__canvas";
    canvas.setAttribute("aria-hidden", "true");
    root.appendChild(canvas);
    const overlay = document.createElement("div");
    overlay.className = "hero-glass-overlay";
    overlay.setAttribute("aria-hidden", "true");
    document.body.appendChild(overlay);

    const mobile = window.matchMedia("(max-width: 767px)").matches;
    const fineQuery = window.matchMedia("(pointer: fine) and (min-width: 768px)");

    // Cached layout: the frame loop reads only window.scrollY.
    const layout = {
      heroTop: 0, heroW: 1, heroH: 1, vw: 1, vh: 1,
      box: { x: 0, y: 0, w: 0, h: 0 } as GlassBox,
      stageBox: { x: 0, y: 0, w: 0, h: 0 } as GlassBox,
    };
    function measure() {
      const heroRect = hero!.getBoundingClientRect();
      const slotRect = slot!.getBoundingClientRect();
      let top = 0;
      for (let el: HTMLElement | null = hero!; el; el = el.offsetParent as HTMLElement | null) top += el.offsetTop;
      layout.heroTop = top;
      layout.heroW = hero!.clientWidth || 1;
      layout.heroH = hero!.offsetHeight || 1;
      layout.vw = window.innerWidth || 1;
      layout.vh = window.innerHeight || 1;
      layout.box = {
        x: slotRect.left - heroRect.left,
        y: slotRect.top - heroRect.top,
        w: slotRect.width,
        h: slotRect.height,
      };
      // The loader's prism box, in viewport pixels (kept once the loader has gone).
      const stageRect = loaderBox?.getBoundingClientRect();
      if (stageRect && stageRect.width > 0 && document.body.dataset.loaded !== "true") {
        layout.stageBox = { x: stageRect.left, y: stageRect.top, w: stageRect.width, h: stageRect.height };
      }
      markDirty();
    }

    // Pointer: one smoothed value drives the A (tilt and light) and the avatar (shift) in the
    // same frame, so the avatar's elbow never slides on the glass.
    const pointer = { tx: 0, ty: 0, x: 0, y: 0 };
    root.dataset.pointerState = fineQuery.matches ? "idle" : "disabled";
    const onPointer = (event: PointerEvent) => {
      if (!fineQuery.matches) return;
      pointer.tx = clamp01(event.clientX / layout.vw) * 2 - 1;
      pointer.ty = clamp01(event.clientY / layout.vh) * 2 - 1;
      if (root.dataset.pointerState !== "active") root.dataset.pointerState = "active";
      markDirty();
    };
    const settlePointer = () => {
      pointer.tx = 0;
      pointer.ty = 0;
      if (root.dataset.pointerState !== "disabled") root.dataset.pointerState = "idle";
      markDirty();
    };
    const onFineChange = () => {
      if (!fineQuery.matches) {
        settlePointer();
        root.dataset.pointerState = "disabled";
      } else if (root.dataset.pointerState === "disabled") root.dataset.pointerState = "idle";
    };
    hero.addEventListener("pointermove", onPointer, { passive: true });
    hero.addEventListener("pointerleave", settlePointer);
    window.addEventListener("blur", settlePointer);
    fineQuery.addEventListener("change", onFineChange);
    cleanups.push(() => {
      hero.removeEventListener("pointermove", onPointer);
      hero.removeEventListener("pointerleave", settlePointer);
      window.removeEventListener("blur", settlePointer);
      fineQuery.removeEventListener("change", onFineChange);
    });

    const ro = new ResizeObserver(() => measure());
    ro.observe(hero);
    window.addEventListener("resize", measure);
    window.addEventListener("portfolio:layout-change", measure);
    document.fonts?.ready.then(() => !unmounted && measure()).catch(() => {});
    cleanups.push(() => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
      window.removeEventListener("portfolio:layout-change", measure);
    });

    // ---- Frame loop: renders only when something changed -----------------------------------
    let dirty = true;
    let lastScroll = Number.NaN;
    let lastTime = performance.now();
    let mode: "hero" | "overlay" = "hero";
    let shown = true;
    let groundWritten = "";
    let shiftWritten = "";
    function markDirty() {
      dirty = true;
    }

    const frame: GlassFrame = {
      width: 1, height: 1, box: layout.box, intro: 0, lift: 0, flight: 0,
      tiltX: 0, tiltY: 0, shiftX: 0, shiftY: 0, opacity: 1, night: 0,
      stage: 0, stageBox: layout.stageBox, spin: 0,
    };

    const chapterLive = () => document.querySelector(".work-chapter")?.getAttribute("data-mode") === "engine";

    const setMode = (next: "hero" | "overlay") => {
      if (next === mode) return;
      mode = next;
      // Moving the canvas keeps its WebGL context; only its parent layer changes.
      (next === "overlay" ? overlay : root).appendChild(canvas);
    };

    const setShown = (next: boolean) => {
      if (next === shown) return;
      shown = next;
      canvas.style.visibility = next ? "" : "hidden";
    };

    const tick = () => {
      if (!engine || engine.lost) return;
      const now = performance.now();
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const k = 1 - Math.exp(-dt * 4.2);
      const nx = pointer.x + (pointer.tx - pointer.x) * k;
      const ny = pointer.y + (pointer.ty - pointer.y) * k;
      const moving = nx !== pointer.x || ny !== pointer.y;
      pointer.x = Math.abs(pointer.tx - nx) < 0.0005 ? pointer.tx : nx;
      pointer.y = Math.abs(pointer.ty - ny) < 0.0005 ? pointer.ty : ny;

      if ((inLoader && appearing) || landingTarget >= 0) {
        // Steer the turn by its speed, so it never stops, jumps or snaps (see SPIN_DRIFT).
        let goal: number;
        let floor: number;
        if (landingTarget >= 0) {
          goal = landingTarget;
          floor = -SPIN_MAX;
        } else {
          const share = turnFrom < 1 ? clamp01((loaderProgress() - turnFrom) / (1 - turnFrom)) : 1;
          goal = TURN * share;
          floor = SPIN_DRIFT * (1 - share);
        }
        const wanted = Math.min(SPIN_MAX, Math.max(floor, (goal - stage.spin) * SPIN_GAIN));
        spinSpeed += (wanted - spinSpeed) * (1 - Math.exp(-dt * SPIN_RESPONSE));
        stage.spin += spinSpeed * dt;
        if (
          landingTarget >= 0 && stage.value === 0 &&
          Math.abs(goal - stage.spin) < 0.0005 && Math.abs(spinSpeed) < 0.001
        ) {
          // At rest in the slot: whole turns are the rest pose.
          stage.spin = 0;
          spinSpeed = 0;
          landingTarget = -1;
        }
        dirty = true;
      }

      const scroll = window.scrollY;
      if (!dirty && !moving && scroll === lastScroll) return;
      dirty = false;
      lastScroll = scroll;

      const q = (scroll - layout.heroTop) / layout.heroH;
      const fly = chapterLive();
      const lift = smooth(q / GLASS_LIFT_END);
      const flight = fly ? smooth((q - GLASS_LIFT_END) / (1 - GLASS_LIFT_END)) : 0;
      const past = (scroll - layout.heroTop - layout.heroH) / (layout.vh * GLASS_HANDOFF_VH);
      const opacity = fly ? 1 - clamp01(past) : 1;

      // Hidden once handed over (or, without the flight, once the hero has scrolled away).
      const visible = opacity > 0.001 && (fly || q < 1.05);
      setShown(visible);
      if (!visible) return;

      const overlayMode = (fly && q > GLASS_LIFT_END) || stage.value > 0;
      setMode(overlayMode ? "overlay" : "hero");
      const calm = 1 - lift;
      frame.tiltX = pointer.x * calm;
      frame.tiltY = pointer.y * calm;
      frame.shiftX = pointer.x * 3 * calm;
      frame.shiftY = pointer.y * 2 * calm;
      frame.intro = intro.value;
      frame.lift = lift;
      frame.flight = flight;
      frame.opacity = opacity;
      frame.stage = stage.value;
      frame.stageBox = layout.stageBox;
      frame.spin = stage.spin;
      frame.night = Math.max(fly ? smooth((q - 0.35) / 0.65) : 0, LOADER_NIGHT * stage.value);

      if (overlayMode) {
        // Where the hero (and so the slot) is on screen: it lags the scroll by HERO_PARALLAX.
        const heroY = layout.heroTop - scroll + HERO_PARALLAX * layout.heroH * clamp01(q);
        frame.width = layout.vw;
        frame.height = layout.vh;
        frame.box = { ...layout.box, y: layout.box.y + heroY };
      } else {
        frame.width = layout.heroW;
        frame.height = layout.heroH;
        frame.box = layout.box;
      }
      engine.draw(frame, now);

      // In the loader the live A is drawn hidden until the GPU has caught up with it (its first
      // frames at full-screen size can take a while), then fades in over the still.
      if (inLoader && !appearing) {
        if (!gpuSettled) {
          gpuSettled = engine.settled();
          warmSince = now;
        } else if (gpuSettled() || now - warmSince > 2000) beginAppear(0.7);
      }
      const fade = stage.appear >= 1 ? "" : stage.appear.toFixed(3);
      if (fade !== fadeWritten) {
        fadeWritten = fade;
        canvas.style.opacity = fade;
      }

      // (Only while the loader is up: once it lifts away the A is facing front again.)
      if (inLoader && loaderPrism) writeRefraction(loaderPrism, stage.spin);

      // The loader's still A fades only once the live A drawn over it is half in, in this same
      // frame: if the main thread stalls, both hold, so the letter can never blink out.
      if (loaderPoster) {
        const still = (1 - clamp01((stage.appear - 0.5) / 0.5)).toFixed(3);
        if (still !== posterWritten) {
          posterWritten = still;
          loaderPoster.style.opacity = still;
        }
      }

      // The avatar's shift and the glass's ground light: written only when they change.
      const shift = `translate3d(${frame.shiftX.toFixed(2)}px,${frame.shiftY.toFixed(2)}px,0)`;
      if (avatarShift && shift !== shiftWritten) {
        shiftWritten = shift;
        avatarShift.style.transform = shift;
      }
      const ground = ((1 - lift) * (1 - stage.value)).toFixed(3);
      if (ground !== groundWritten) {
        groundWritten = ground;
        grounds.forEach((el) => (el.style.opacity = ground));
      }
    };

    /**
     * The loader's light follows the A as it turns, like a prism: the white beam meets its left
     * face and the spectrum leaves its right face wherever they are now; the fan bends and opens
     * as the light meets the glass more obliquely, and fades as the A turns edge-on (there is
     * little glass in the beam's path). CSS reads these on the beam, inner ray and spectrum.
     */
    function writeRefraction(target: HTMLElement, spin: number) {
      const c = Math.abs(Math.cos(spin));
      const sn = Math.sin(spin);
      const face = 0.12 + 0.88 * c; // the A's apparent width, as a share of its width at rest
      const w = layout.stageBox.w;
      const oblique = 1 - c;
      const values = [
        ["--refr-face", face.toFixed(3)],
        ["--refr-in", `${((1 - face) * w * 0.33).toFixed(1)}px`],
        ["--refr-out", `${(-(1 - face) * w * 0.3).toFixed(1)}px`],
        ["--refr-tilt", `${(2.5 + 9 * sn + 5 * oblique).toFixed(2)}deg`],
        ["--refr-spread", `${(2.6 * (0.75 + 1.5 * oblique)).toFixed(2)}deg`],
        ["--refr-alpha", (0.3 + 0.7 * Math.pow(c, 0.6)).toFixed(3)],
      ] as const;
      const key = values.map((entry) => entry[1]).join("|");
      if (key === refractionWritten) return;
      refractionWritten = key;
      for (const [name, value] of values) target.style.setProperty(name, value);
    }

    function loaderProgress() {
      const value = Number.parseFloat(loaderEl?.style.getPropertyValue("--loader-p") ?? "");
      return Number.isFinite(value) ? clamp01(value) : 0;
    }

    function beginAppear(duration: number) {
      if (appearing) return;
      appearing = true;
      turnFrom = loaderProgress();
      gsap.to(stage, { appear: 1, duration, ease: "sine.inOut", onUpdate: markDirty });
    }

    gsap.ticker.add(tick);
    cleanups.push(() => gsap.ticker.remove(tick));

    // A late engine is discarded: once the poster has taken over, it owns this visit.
    let discarded = false;
    const fallBack = () => {
      if (discarded || unmounted) return;
      discarded = true;
      canvas.remove();
      showPoster("fallback");
    };
    const timeout = window.setTimeout(() => {
      if (!engine) fallBack();
    }, ENGINE_TIMEOUT_MS);

    import("@/components/hero/glass-a-engine")
      .then(async ({ createGlassEngine }) => {
        if (discarded || unmounted) return;
        const created = createGlassEngine(canvas, { maxDpr: mobile ? 1.75 : 2 });
        await created.compile();
        if (discarded || unmounted) {
          created.dispose();
          return;
        }
        measure();
        engine = created;
        // Still loading: take over from the loader's still render of the A, in the same pose.
        if (
          loaderEl && loaderBox && !introStarted &&
          loaderEl.dataset.state !== "done" && document.body.dataset.loaded !== "true" &&
          layout.stageBox.w > 0
        ) {
          inLoader = true;
          intro.value = 1;
          stage.value = 1;
          stage.appear = 0;
          overlay.dataset.stage = "loader";
          loaderEl.dataset.glass = "live";
        }
        tick();
        window.clearTimeout(timeout);
        hero.dataset.heroGlass = "live";
        commitReady("ready");
        if (introStarted) gsap.to(intro, { value: 1, duration: 1.45, ease: "expo.out", onUpdate: markDirty });
        if (process.env.NODE_ENV !== "production") {
          // Dev-only hook for scripts/render-glass-poster.mjs.
          (window as PosterWindow).__heroGlassPoster = (bleed: number) => {
            measure();
            return created.snapshot(
              {
                width: layout.heroW, height: layout.heroH, box: layout.box, intro: 1, lift: 0, flight: 0,
                tiltX: 0, tiltY: 0, shiftX: 0, shiftY: 0, opacity: 1, night: 0,
                stage: 0, stageBox: layout.box, spin: 0,
              },
              bleed,
            );
          };
        }
      })
      .catch(fallBack);

    return () => {
      unmounted = true;
      window.clearTimeout(timeout);
      gsap.killTweensOf(intro);
      gsap.killTweensOf(stage);
      if (loaderEl) delete loaderEl.dataset.glass;
      if (loaderPoster) loaderPoster.style.opacity = "";
      cleanups.forEach((fn) => fn());
      engine?.dispose();
      engine = null;
      canvas.remove();
      overlay.remove();
      if (avatarShift) avatarShift.style.transform = "";
      grounds.forEach((el) => (el.style.opacity = ""));
      delete (window as PosterWindow).__heroGlassPoster;
      delete hero.dataset.heroGlass;
      delete hero.dataset.heroAccents;
    };
  }, [reducedMotion]);

  return (
    <div
      ref={rootRef}
      className="hero-visual"
      aria-hidden="true"
      data-hero-visual
      data-hero-visual-state="loading"
      data-motion-profile="pending"
      data-pointer-state="idle"
    />
  );
}
