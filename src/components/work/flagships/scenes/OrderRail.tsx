"use client";

import Image from "next/image";
import { useEffect, useImperativeHandle, useMemo, useRef, type FocusEvent, type Ref } from "react";
import type { Flagship, Shot } from "@/data/flagships";
import { sceneShots } from "@/data/flagships";
import type { Project } from "@/data/types";
import { SceneCopy, type ExploreHandler } from "../SceneCopy";
import { createWriter, easeInOut, glide, lerp, type SceneHandle, seg, stepAt } from "../stage-loop";

type Props = {
  flagship: Flagship;
  project: Project;
  onExplore: ExploreHandler;
  /** Scrolls the page to a point in this scene (0..1), so keyboard focus never sits off-screen. */
  onSeek: (local: number) => void;
  anchorId?: string;
  ref?: Ref<SceneHandle>;
};

const { crav } = sceneShots;
/** The order ticket: what each captured screen is for, in the order a visitor meets them. */
const STEPS: readonly { shot: Shot; name: string; note: string }[] = [
  { shot: crav.home, name: "Discover", note: "The burger, front and centre" },
  { shot: crav.story, name: "Taste", note: "The signature, with Order now" },
  { shot: crav.menu, name: "Choose", note: "The burgers page" },
  { shot: crav.spices, name: "Spice", note: "What goes into it" },
];
const COUNT = STEPS.length + 1;
/** How far the steps that are not in hand sit back. Full size is layout size, so the lifted one is crisp. */
const REST_SCALE = 0.76;

/**
 * CRAV Burgers, "The Order Rail": the visit laid out as a ticket, all five stops in view. Scrolling
 * down takes each one in hand in turn while a giant CRAV slides behind; the last stop is the
 * real page on a phone.
 */
export function OrderRail({ flagship, project, onExplore, onSeek, anchorId, ref }: Props) {
  const rootRef = useRef<HTMLElement>(null);
  const writer = useMemo(() => createWriter(), []);
  const geometry = useRef({ rail: 0, widths: [] as number[], lefts: [] as number[], slide: 0, page: 0, narrow: false });
  const els = useRef<{
    word: HTMLElement | null;
    page: HTMLElement | null;
    steps: HTMLElement[];
    items: HTMLElement[];
  }>({ word: null, page: null, steps: [], items: [] });

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const track = root.querySelector<HTMLElement>("[data-track]");
    const page = root.querySelector<HTMLElement>("[data-phone-page]");
    const screen = root.querySelector<HTMLElement>("[data-phone-screen]");
    els.current = {
      word: root.querySelector<HTMLElement>("[data-word]"),
      page,
      steps: Array.from(root.querySelectorAll<HTMLElement>("[data-step]")),
      items: Array.from(root.querySelectorAll<HTMLElement>("[data-step-item]")),
    };
    const measure = () => {
      const narrow = window.matchMedia("(max-width: 767px)").matches;
      geometry.current = {
        narrow,
        // Layout positions (offset*), so the transforms below never feed back into them.
        rail: track?.clientWidth ?? 0,
        widths: els.current.steps.map((s) => s.offsetWidth),
        lefts: els.current.steps.map((s) => s.offsetLeft - els.current.steps[0].offsetLeft),
        slide: root.clientWidth * 0.2,
        page: page && screen ? Math.max(0, page.offsetHeight - screen.clientHeight) : 0,
      };
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(root);
    if (page) ro.observe(page);
    els.current.steps.forEach((s) => ro.observe(s));
    return () => ro.disconnect();
  }, []);

  useImperativeHandle(
    ref,
    (): SceneHandle => ({
      render(local, { reduce }) {
        const { put, attr } = writer;
        const { rail, widths, lefts, slide, page: pageTravel, narrow } = geometry.current;
        const { word, page, steps, items } = els.current;
        if (reduce) {
          put(word, "transform", "");
          put(page, "transform", "");
          steps.forEach((s) => {
            attr(s, "data-current", null);
            put(s, "transform", "");
            put(s, "--step-scale", "");
          });
          items.forEach((s) => {
            attr(s, "data-current", null);
            put(s, "transform", "");
          });
          return;
        }
        const t = easeInOut(seg(local, 0.04, 0.96));
        put(word, "transform", narrow ? "" : `translate3d(${(slide * t).toFixed(1)}px,0,0)`);
        // On the phone the real mobile page scrolls: through the whole scene when narrow,
        // through the last stop on wide screens.
        const scroll = narrow ? seg(local, 0.05, 0.95) : seg(local, 0.76, 1);
        put(page, "transform", `translate3d(0,${(-pageTravel * scroll).toFixed(1)}px,0)`);
        const current = stepAt(local, COUNT);
        // The step in hand stands at full size and its neighbours sit back. It holds through the
        // middle of its stretch, then hands over to the next one as the scroll moves on.
        const pos = Math.min(COUNT - 1, Math.max(0, local * COUNT - 0.5));
        const lift = (k: number) => 1 - glide(seg(Math.abs(pos - k), 0.2, 0.8));
        // The row always runs margin to margin: as one step grows its neighbours make room, and
        // what is left is shared out as even gaps.
        const scales = steps.map((_, k) => lerp(REST_SCALE, 1, lift(k)));
        const used = widths.reduce((sum, w, k) => sum + w * scales[k], 0);
        const gap = (rail - used) / (COUNT - 1);
        let x = 0;
        steps.forEach((s, k) => {
          attr(s, "data-current", k === current ? "" : null);
          // Narrow screens show only the phone, always at full size.
          put(s, "transform", narrow ? "" : `translate3d(${(x - lefts[k]).toFixed(1)}px,0,0)`);
          put(s, "--step-scale", narrow ? "" : scales[k].toFixed(4));
          x += widths[k] * scales[k] + gap;
        });
        items.forEach((s, k) => {
          attr(s, "data-current", k === current ? "" : null);
          put(s, "transform", narrow ? `scale(${lerp(0.96, 1.1, lift(k)).toFixed(4)})` : "");
        });
      },
      enter(t) {
        // The red word slams in from the right edge as the daylight comes on.
        const k = easeInOut(t);
        writer.put(els.current.word, "transform", `translate3d(${((1 - k) * 100).toFixed(2)}%,0,0)`);
      },
    }),
    [writer],
  );

  const seekOnFocus = (index: number) => (event: FocusEvent<HTMLElement>) => {
    if (!event.currentTarget.matches(":focus-visible")) return;
    onSeek((index + 0.5) / COUNT);
  };

  return (
    <article
      ref={rootRef}
      id={anchorId}
      className="fs-scene fs-rail"
      data-flagship={flagship.slug}
      data-tone="light"
      aria-labelledby="fs-title-crav"
    >
      <div className="fs-rail__word" data-word aria-hidden="true">
        CRAV
      </div>
      <SceneCopy
        project={project}
        number={2}
        onExplore={onExplore}
        className="fs-rail__copy"
        title={
          <h3 id="fs-title-crav" className="fs-rail__title">
            CRAV Burgers
          </h3>
        }
      />
      {/* Narrow screens: the ticket as a list beside the phone. */}
      <ol className="fs-rail__ticket" aria-hidden="true">
        {[...STEPS.map((s) => s.name), "On mobile"].map((name, k) => (
          <li key={name} data-step-item>
            <span>{String(k + 1).padStart(2, "0")}</span> {name}
          </li>
        ))}
      </ol>
      <div className="fs-rail__viewport">
        <ol className="fs-rail__track" data-track>
          {STEPS.map(({ shot, name, note }, k) => (
            <li key={shot.src} className="fs-step" data-step>
              <button
                type="button"
                className="fs-step__card"
                aria-label={`${name}: ${note}. Explore project at this screen`}
                onFocus={seekOnFocus(k)}
                onClick={(event) => onExplore(flagship.shots.indexOf(shot), event.currentTarget)}
              >
                <span className="fs-step__head">
                  <span className="fs-step__no">{String(k + 1).padStart(2, "0")}</span>
                  <span className="fs-step__name">{name}</span>
                </span>
                <span className="fs-step__shot">
                  <Image src={shot.src} alt={shot.alt} width={shot.width} height={shot.height} sizes="(max-width: 767px) 1px, 26vw" />
                </span>
                <span className="fs-step__note">{note}</span>
              </button>
            </li>
          ))}
          <li className="fs-step fs-step--phone" data-step>
            <button
              type="button"
              className="fs-step__card"
              aria-label="On mobile: the real CRAV page on a phone. Explore project"
              onFocus={seekOnFocus(STEPS.length)}
              onClick={(event) => onExplore(flagship.shots.indexOf(crav.mobileHome), event.currentTarget)}
            >
              <span className="fs-step__head">
                <span className="fs-step__no">{String(COUNT).padStart(2, "0")}</span>
                <span className="fs-step__name">On mobile</span>
              </span>
              <span className="fs-phone">
                <span className="fs-phone__screen" data-phone-screen>
                  {flagship.preview.kind === "scroll" ? (
                    <Image
                      data-phone-page
                      src={flagship.preview.tall.src}
                      alt={flagship.preview.tall.alt}
                      width={flagship.preview.tall.width}
                      height={flagship.preview.tall.height}
                      sizes="(max-width: 767px) 44vw, 12vw"
                    />
                  ) : null}
                </span>
              </span>
              <span className="fs-step__note">The same page, scrolled on a phone</span>
            </button>
          </li>
        </ol>
      </div>
    </article>
  );
}
