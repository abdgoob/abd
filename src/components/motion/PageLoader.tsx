"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";
import type { CSSProperties } from "react";
import { getGsap } from "@/lib/gsap";
import { useReducedMotion } from "@/hooks/useReducedMotion";

type KillableTimeline = { kill: () => void };

type IntroPhase =
  | "navigation"
  | "title"
  | "glass"
  | "avatar"
  | "rolling"
  | "support"
  | "complete";

type TaskId = "interface" | "type" | "portrait" | "glass" | "work";

/**
 * What the loader waits for. The weights are rough shares of the real start-up cost: the work
 * chapter (three.js chunk, shader programs, eleven word textures and the project screenshots) is
 * by far the largest, so it owns most of the countdown.
 */
const TASKS: ReadonlyArray<{ id: TaskId; weight: number }> = [
  { id: "interface", weight: 8 },
  { id: "type", weight: 10 },
  { id: "portrait", weight: 12 },
  { id: "glass", weight: 25 },
  { id: "work", weight: 45 },
];

const TOTAL = TASKS.reduce((sum, task) => sum + task.weight, 0);

/** Spectrum rays leaving the prism, top to bottom (muted, so they glow rather than glare). */
const RAYS = ["#c8587a", "#c98a4e", "#c9b45e", "#4fa886", "#4f86c0", "#7d52c0"];

// Waiting stops here whatever happens: a slow network never keeps the page hidden.
const WATCHDOG_MS = 5000;

// The countdown's pace. It never runs ahead of a MIN_TOTAL_S countdown from the moment the loader
// appears, so a fast load still reads as a calm countdown (the glass A turns once in step with
// it); when loading is slow it catches up briskly (up to MAX_RATE per cent a second) instead of
// adding its own seconds on top, and it eases into each value it reaches rather than snapping.
const MIN_TOTAL_S = 4.5;
const MAX_RATE = 80;
const MIN_RATE = 10;

const pad = (value: number) => String(value).padStart(3, "0");

// What the entrance animates, and where each part starts. The start states are applied while the
// loader still covers the page, so the moment the loader leaves costs no style work.
const ENTRANCE = {
  header: "[data-site-header]",
  title: "[data-hero-title] .reveal-text__inner",
  avatar: "[data-hero-avatar-reveal]",
  support: "[data-hero-footer], [data-hero-scroll-cue]",
} as const;

export function PageLoader() {
  const rootRef = useRef<HTMLDivElement>(null);
  const numberRef = useRef<HTMLSpanElement>(null);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    const root = rootRef.current;
    const number = numberRef.current;
    if (!root || !number) return;
    const { gsap } = getGsap();
    const fractions = new Map<TaskId, number>(TASKS.map((task) => [task.id, 0]));
    let display = 0;
    let target = 0;
    let counting = false;
    // Set on cleanup: font, image and progress callbacks can still arrive after it, and must not
    // start this instance counting again (in development React mounts effects twice).
    let disposed = false;
    let finished = false;
    let loaderTimeline: KillableTimeline | null = null;
    let slide: Animation | null = null;
    const heroVisual =
      document.querySelector<HTMLElement>("[data-hero-visual]");

    if (!reducedMotion) {
      // The header only slides: it is off screen at the start, and fading it would briefly make
      // it a backdrop root (its blur would sample nothing, then pop).
      gsap.set(ENTRANCE.header, { yPercent: -110 });
      // Far enough down to clear the taller mask of "Hi, I'm" (it keeps room for the comma).
      gsap.set(ENTRANCE.title, { yPercent: 135 });
      gsap.set(ENTRANCE.avatar, { clipPath: "inset(100% 0 0 0)", yPercent: 6 });
      gsap.set(ENTRANCE.support, { y: 24, opacity: 0 });
    }

    const markPhase = (phase: IntroPhase) => {
      if (heroVisual) heroVisual.dataset.introState = phase;
      window.dispatchEvent(
        new CustomEvent("portfolio:hero-intro-phase", {
          detail: { phase },
        }),
      );
    };

    const completeExperience = () => {
      markPhase("complete");
      root.style.display = "none";
      document.body.dataset.loaded = "true";
      document.body.dataset.experienceReady = "true";
      window.dispatchEvent(new CustomEvent("portfolio:loader-complete"));
    };

    const finish = () => {
      if (finished) return;
      finished = true;
      root.dataset.state = "done";
      const timeline = gsap.timeline({
        id: "loaderTimeline",
        onComplete: completeExperience,
      });
      loaderTimeline = timeline;

      if (reducedMotion) {
        timeline
          .call(() => markPhase("navigation"))
          .call(() => markPhase("title"))
          .call(() => markPhase("glass"))
          .call(() => markPhase("avatar"))
          .call(() => {
            markPhase("rolling");
          })
          .call(() => markPhase("support"))
          .to(root, { opacity: 0, duration: 0.12 });
        return;
      }

      // Absolute times (seconds after the countdown reaches zero).
      timeline
        // The prism flashes (CSS, on data-state="done"). Then the panel lifts away as a Web
        // Animation (on the compositor, smooth even while the entrance starts work on the main
        // thread; the empty tween holds its place), and the glass A, drawn above the loader,
        // turns and flies into its slot in the name (HeroVisual plays it on the "glass" phase).
        .call(
          () => {
            slide = root.animate(
              [{ transform: "translate3d(0, 0, 0)" }, { transform: "translate3d(0, -102%, 0)" }],
              { duration: 1100, easing: "cubic-bezier(0.77, 0, 0.175, 1)", fill: "forwards" },
            );
            markPhase("glass");
          },
          undefined,
          0.45,
        )
        .to({}, { duration: 1.1 }, 0.45)
        .call(() => markPhase("navigation"), undefined, 1.0)
        .to(
          ENTRANCE.header,
          {
            yPercent: 0,
            duration: 0.65,
            ease: "power3.out",
          },
          1.02,
        )
        .call(() => markPhase("title"), undefined, 1.3)
        // The name rises while the A is still on its way into it.
        .to(
          ENTRANCE.title,
          {
            yPercent: 0,
            duration: 1,
            stagger: 0.08,
            ease: "power4.out",
          },
          1.36,
        )
        // The avatar arrives as the A lands (HeroVisual's landing ends near 2.9 s), so he leans
        // on it the moment it is there.
        .call(() => markPhase("avatar"), undefined, 2.25)
        .to(
          ENTRANCE.avatar,
          {
            clipPath: "inset(0% 0 0 0)",
            yPercent: 0,
            duration: 1,
            ease: "power4.out",
          },
          2.25,
        )
        .call(() => markPhase("rolling"), undefined, 2.7)
        .call(() => markPhase("support"), undefined, 3.0)
        .to(
          ENTRANCE.support,
          {
            y: 0,
            opacity: 1,
            duration: 0.6,
            stagger: 0.08,
            ease: "power3.out",
          },
          3.06,
        );
    };

    let shown = -1;
    const render = () => {
      const loaded = Math.round(display);
      root.style.setProperty("--loader-p", (display / 100).toFixed(4));
      if (loaded === shown) return;
      shown = loaded;
      number.textContent = pad(100 - loaded);
      root.setAttribute("aria-valuenow", String(loaded));
    };

    // The countdown follows the real progress at a steady pace (see MAX_RATE), so it always
    // reads as a countdown rather than a jump, and new progress never restarts its motion.
    const startedAt = performance.now();
    const step = (_time: number, deltaMs: number) => {
      const paced = ((performance.now() - startedAt) / 1000 / MIN_TOTAL_S) * 100;
      const goal = Math.min(target, paced);
      const gap = goal - display;
      if (gap > 0) {
        const rate = Math.min(MAX_RATE, Math.max(MIN_RATE, gap * 3));
        display = Math.min(goal, display + (rate * deltaMs) / 1000);
        render();
      }
      if (display >= 100) {
        stopCounting();
        finish();
      }
    };
    const stopCounting = () => {
      if (!counting) return;
      counting = false;
      gsap.ticker.remove(step);
    };
    const advance = () => {
      if (reducedMotion) {
        display = target;
        render();
        if (display >= 100) finish();
        return;
      }
      if (counting) return;
      counting = true;
      gsap.ticker.add(step);
    };

    const set = (id: TaskId, fraction: number) => {
      if (disposed) return;
      const value = Math.max(fractions.get(id) ?? 0, Math.min(1, fraction));
      if (value === fractions.get(id)) return;
      fractions.set(id, value);
      const sum = TASKS.reduce(
        (total, task) => total + task.weight * (fractions.get(task.id) ?? 0),
        0,
      );
      target = Math.round((sum / TOTAL) * 100);
      advance();
    };

    set("interface", 1);
    document.fonts.ready.then(() => set("type", 1)).catch(() => set("type", 1));

    const avatar = document.querySelector<HTMLImageElement>(
      "[data-hero-avatar-image]",
    );
    // Decoded ahead too, so the reveal never waits on a decode mid-animation.
    const handleAvatar = () => {
      const decoded = avatar?.decode ? avatar.decode() : Promise.resolve();
      decoded.catch(() => undefined).then(() => set("portrait", 1));
    };
    if (!avatar) {
      set("portrait", 1);
    } else if (avatar.complete && avatar.naturalWidth > 0) {
      handleAvatar();
    } else {
      avatar.addEventListener("load", handleAvatar, { once: true });
      avatar.addEventListener("error", handleAvatar, { once: true });
    }

    const handleHeroVisual = () => set("glass", 1);
    if (
      !heroVisual ||
      ["ready", "fallback"].includes(
        heroVisual.dataset.heroVisualState ?? "",
      )
    ) {
      set("glass", 1);
    } else {
      window.addEventListener("portfolio:hero-visual-ready", handleHeroVisual, {
        once: true,
      });
    }

    // The work chapter warms up behind the loader (WorkChapter reports it).
    const handleWork = (event: Event) => {
      const detail = (event as CustomEvent<{ value?: number; state?: string }>)
        .detail;
      set("work", detail?.state ? 1 : (detail?.value ?? 0));
    };
    const chapter = document.querySelector(".work-chapter");
    if (!chapter || document.body.dataset.workWarm) set("work", 1);
    else window.addEventListener("portfolio:work-progress", handleWork);

    const watchdog = window.setTimeout(() => {
      TASKS.forEach((task) => set(task.id, 1));
    }, WATCHDOG_MS);

    return () => {
      disposed = true;
      window.clearTimeout(watchdog);
      avatar?.removeEventListener("load", handleAvatar);
      avatar?.removeEventListener("error", handleAvatar);
      window.removeEventListener(
        "portfolio:hero-visual-ready",
        handleHeroVisual,
      );
      window.removeEventListener("portfolio:work-progress", handleWork);
      loaderTimeline?.kill();
      slide?.cancel();
      if (!finished && !reducedMotion) {
        // Interrupted before the entrance (e.g. the motion preference changed): show everything.
        gsap.set(Object.values(ENTRANCE).join(", "), {
          clearProps: "transform,opacity,clipPath",
        });
      }
      stopCounting();
    };
  }, [reducedMotion]);

  return (
    <div
      className="page-loader"
      ref={rootRef}
      role="progressbar"
      aria-label="Loading portfolio"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={0}
      data-state="loading"
    >
      <span className="page-loader__label">
        Abdullah / Creative developer
      </span>

      <div className="page-loader__prism" aria-hidden="true">
        <span className="page-loader__halo" />
        <span className="page-loader__floor" />
        <span className="page-loader__beam" />
        <span className="page-loader__inner-ray" />
        <span className="page-loader__spectrum">
          <span className="page-loader__fan">
            {RAYS.map((color, index) => (
              <span
                key={color}
                className="page-loader__ray"
                style={{ "--ray": color, "--i": index } as CSSProperties}
              />
            ))}
          </span>
        </span>
        {/* The glass A: a still render of the hero's letter (same pose), which the live WebGL
            A takes over from once its shaders are ready (HeroVisual draws it above the loader). */}
        <span className="page-loader__glass" data-loader-glass-box>
          <span className="page-loader__poster" data-loader-poster>
            <Image
              src="/media/hero/glass-a.webp"
              alt=""
              fill
              priority
              sizes="(max-width: 767px) 70vw, 26vw"
              draggable={false}
            />
          </span>
        </span>
      </div>

      <div className="page-loader__meter" aria-hidden="true">
        <span className="page-loader__status">Preparing the experience</span>
        <span className="page-loader__track">
          <span className="page-loader__fill" />
        </span>
      </div>

      <p className="page-loader__count">
        <span className="page-loader__count-label">T–</span>
        <span className="page-loader__number" ref={numberRef}>
          100
        </span>
      </p>
    </div>
  );
}
