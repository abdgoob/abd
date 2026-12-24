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
 * What the loader waits for, in the order it is listed. The weights are rough shares of the
 * real start-up cost: the work chapter (three.js chunk, shader programs, eleven word textures
 * and the project screenshots) is by far the largest, so it owns most of the countdown.
 */
const TASKS: ReadonlyArray<{ id: TaskId; label: string; detail: string; weight: number }> = [
  { id: "interface", label: "Interface", detail: "Layout and scripts", weight: 8 },
  { id: "type", label: "Typeface", detail: "Helvetica", weight: 10 },
  { id: "portrait", label: "Portrait", detail: "Hero image", weight: 12 },
  { id: "glass", label: "Glass A", detail: "Shaders", weight: 25 },
  { id: "work", label: "Selected work", detail: "Scenes and screenshots", weight: 45 },
];

const TOTAL = TASKS.reduce((sum, task) => sum + task.weight, 0);

/** Spectrum rays leaving the prism, top to bottom. */
const RAYS = ["#ff3d6e", "#ff9d2e", "#ffe14a", "#3fe0a0", "#3fa2ff", "#a020ff"];

// Waiting stops here whatever happens: a slow network never keeps the page hidden.
const WATCHDOG_MS = 5500;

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
    const display = { value: 0 };
    let target = 0;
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
              { duration: 740, easing: "cubic-bezier(0.77, 0, 0.175, 1)", fill: "forwards" },
            );
            markPhase("glass");
          },
          undefined,
          0.32,
        )
        .to({}, { duration: 0.74 }, 0.32)
        .call(() => markPhase("navigation"), undefined, 0.58)
        .to(
          ENTRANCE.header,
          {
            yPercent: 0,
            duration: 0.48,
            ease: "power3.out",
          },
          0.6,
        )
        .call(() => markPhase("title"), undefined, 0.84)
        // The name rises while the A is still on its way into it.
        .to(
          ENTRANCE.title,
          {
            yPercent: 0,
            duration: 0.76,
            stagger: 0.07,
            ease: "power4.out",
          },
          0.9,
        )
        // The avatar arrives as the A lands, so he leans on it the moment it is there.
        .call(() => markPhase("avatar"), undefined, 1.5)
        .to(
          ENTRANCE.avatar,
          {
            clipPath: "inset(0% 0 0 0)",
            yPercent: 0,
            duration: 0.82,
            ease: "power4.out",
          },
          1.5,
        )
        .call(() => markPhase("rolling"), undefined, 1.9)
        .call(() => markPhase("support"), undefined, 2.2)
        .to(
          ENTRANCE.support,
          {
            y: 0,
            opacity: 1,
            duration: 0.5,
            stagger: 0.06,
            ease: "power3.out",
          },
          2.28,
        );
    };

    const render = () => {
      const loaded = Math.round(display.value);
      number.textContent = pad(100 - loaded);
      root.style.setProperty("--loader-p", (display.value / 100).toFixed(4));
      root.setAttribute("aria-valuenow", String(loaded));
    };

    // The countdown eases toward the real progress, never faster than about a second for the
    // whole range, so it always reads as a countdown rather than a jump.
    const advance = () => {
      const distance = Math.abs(target - display.value);
      gsap.to(display, {
        value: target,
        duration: reducedMotion ? 0.01 : Math.max(0.3, (distance / 100) * 1.15),
        ease: "power1.out",
        overwrite: true,
        onUpdate: render,
        onComplete: () => {
          if (target >= 100) finish();
        },
      });
    };

    const set = (id: TaskId, fraction: number) => {
      const value = Math.max(fractions.get(id) ?? 0, Math.min(1, fraction));
      if (value === fractions.get(id)) return;
      fractions.set(id, value);
      const row = root.querySelector<HTMLElement>(`[data-loader-task="${id}"]`);
      if (row) row.dataset.state = value >= 1 ? "done" : "active";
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
      gsap.killTweensOf(display);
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
      <span className="page-loader__status">Preparing the experience</span>

      <div className="page-loader__prism" aria-hidden="true">
        <span className="page-loader__halo" />
        <span className="page-loader__beam" />
        <span className="page-loader__inner-ray" />
        <span className="page-loader__spectrum">
          {RAYS.map((color, index) => (
            <span
              key={color}
              className="page-loader__ray"
              style={{ "--ray": color, "--i": index } as CSSProperties}
            />
          ))}
        </span>
        {/* The glass A: a still render of the hero's letter (same pose), which the live WebGL
            A takes over from once its shaders are ready (HeroVisual draws it above the loader). */}
        <span className="page-loader__glass" data-loader-glass-box>
          <span className="page-loader__poster">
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

      <ol className="page-loader__tasks">
        {TASKS.map((task, index) => (
          <li key={task.id} data-loader-task={task.id} data-state="pending">
            <span className="page-loader__task-index">
              {String(index + 1).padStart(2, "0")}
            </span>
            <span className="page-loader__task-label">{task.label}</span>
            <span className="page-loader__task-detail">{task.detail}</span>
          </li>
        ))}
      </ol>

      <p className="page-loader__count">
        <span className="page-loader__count-label">T–</span>
        <span className="page-loader__number" ref={numberRef}>
          100
        </span>
      </p>
    </div>
  );
}
