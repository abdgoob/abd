"use client";

import Image from "next/image";
import { useRef } from "react";
import { person, site } from "@/data/site";
import { createWriter, easeOut, glide, lerp, seg } from "@/components/work/flagships/stage-loop";
import { LitEdge } from "./LitEdge";
import { useChapter } from "./use-chapter";
import "./finale.css";

/** The person's own scene, then the hold while Contact arrives over it. */
const SCENE = 166;
const COVER = 100;
const LEN = SCENE + COVER;
/** The figure is laid out at its closest, so it is sharpest when it is largest. */
const FAR = 0.47;

/** About: the camera moves in on the person, through the words that describe the job. */
export function AboutSection() {
  const ref = useRef<HTMLElement>(null);

  useChapter(ref, LEN, (section) => {
    const { put, attr } = createWriter();
    const one = (s: string) => section.querySelector<HTMLElement>(s);
    const all = (s: string) => Array.from(section.querySelectorAll<HTMLElement>(s));
    const lines = all("[data-line]");
    const figure = one("[data-figure]");
    const stage = one("[data-stage]");
    const shaft = one("[data-shaft]");
    const edge = section.querySelector<SVGElement>("[data-edge]");
    const pool = one("[data-pool]");
    const intro = one("[data-intro]");
    const crafts = one("[data-crafts]");
    const rows = all("[data-craft]");
    const action = one("[data-action]");
    let staged = false;
    const onFocus = () => {
      if (staged) return;
      const top = section.getBoundingClientRect().top + window.scrollY + ((stage?.offsetHeight ?? 0) * 110) / 100;
      window.dispatchEvent(new CustomEvent("portfolio:scroll-to", { detail: { top: Math.round(top) } }));
    };
    action?.addEventListener("focus", onFocus);

    return {
      render(s, ctx) {
        staged = ctx.still || s >= 96;
        if (ctx.still) {
          for (const el of [...lines, figure, shaft, pool, intro, crafts, action, ...rows])
            for (const p of ["transform", "opacity", "visibility"]) put(el, p, "");
          put(stage, "--near", "");
          put(crafts, "pointer-events", "");
          put(stage, "clip-path", "");
          put(edge, "visibility", "hidden");
          rows.forEach((row) => attr(row, "data-on", ""));
          return "lilac";
        }
        // It comes up over the finished page behind a slanted edge of light, which levels as it lands.
        const tilt = ctx.h * (ctx.narrow ? 0.2 : 0.34) * (1 - glide(seg(ctx.raw, -58, -3)));
        put(stage, "clip-path", tilt > 0 ? `polygon(0 ${tilt.toFixed(1)}px,100% 0,100% 100%,0 100%)` : "none");
        put(edge, "height", `${tilt.toFixed(1)}px`);
        put(edge, "visibility", tilt > 0 ? "inherit" : "hidden");
        // Arriving, the three words are out of register and slide into place at different depths.
        const arrive = easeOut(seg(s, -78, 4));
        const away = glide(seg(s, 30, 74));
        const from = [-16, 22, -30];
        const to = [-108, 112, -118];
        lines.forEach((line, k) => {
          const x = lerp(from[k], 0, arrive) + to[k] * away;
          put(line, "transform", `translate3d(${x.toFixed(2)}%,0,0) scale(${(1 + away * (k === 2 ? 0.5 : 0.16)).toFixed(4)})`);
          put(line, "visibility", away >= 1 ? "hidden" : "inherit");
        });
        put(intro, "opacity", (1 - seg(s, 26, 44)).toFixed(3));
        put(intro, "visibility", s >= 44 ? "hidden" : "inherit");

        // The push-in never quite stops: it only slows once the person fills the frame.
        const near = glide(seg(s, 22, 84));
        const drift = seg(s, 84, SCENE);
        const x = ctx.narrow ? lerp(-20, -40, near) : lerp(3, 5, near);
        put(stage, "--near", near.toFixed(3));
        put(
          figure,
          "transform",
          `translate3d(${x.toFixed(2)}vw,${lerp(9 * (1 - arrive), 0, near).toFixed(2)}svh,0) scale(${(lerp(ctx.narrow ? 0.54 : FAR, 1, near) + drift * 0.035).toFixed(4)})`,
        );
        put(shaft, "transform", `translate3d(${lerp(-70, 62, seg(s, -70, SCENE)).toFixed(2)}vw,0,0) skewX(-20.5deg)`);
        put(pool, "opacity", (0.45 + 0.55 * near).toFixed(3));

        // Unseen but still in the tab order: focus brings it on stage.
        put(crafts, "pointer-events", s > 84 ? "auto" : "none");
        const at = seg(s, 78, SCENE - 12) * rows.length;
        rows.forEach((row, k) => {
          const t = easeOut(seg(s, 62 + k * 5, 80 + k * 5));
          put(row, "opacity", t.toFixed(3));
          put(row, "transform", `translate3d(${((1 - t) * -4).toFixed(2)}rem,0,0)`);
          attr(row, "data-on", k === Math.min(rows.length - 1, Math.floor(at)) ? "" : null);
          put(row, "--read", seg(at, k, k + 0.85).toFixed(3));
        });
        put(action, "opacity", seg(s, 84, 96).toFixed(3));
        return "lilac";
      },
      dispose() {
        action?.removeEventListener("focus", onFocus);
      },
    };
  });

  return (
    <section ref={ref} id="about" className="fa fa-about" aria-labelledby="about-title" data-anchor-flush="" style={{ "--len": LEN } as React.CSSProperties}>
      <div className="fa__stage fa-about__stage" data-stage>
        <span className="fa-about__pool" data-pool aria-hidden="true" />
        <h2 id="about-title" className="fa-about__title">
          <span className="fa-about__name">{person.kicker} <span className="sr-only">— </span></span>
          {person.title.map((word, k) => (
            <span key={word} className={`fa-about__line fa-about__line--${k}`} data-line>
              {word}{" "}
            </span>
          ))}
        </h2>
        <div className="fa-about__figure" data-figure aria-hidden="true">
          <Image src="/media/hero/abdullah-avatar.webp" alt="" width={636} height={1604} sizes="(max-width: 767px) 90vw, 50vw" />
        </div>
        <span className="fa-about__shaft" data-shaft aria-hidden="true" />
        <p className="fa-about__intro" data-intro>{person.body}</p>
        <div className="fa-about__crafts" data-crafts>
          <ul>
            {person.crafts.map((craft) => (
              <li key={craft.claim} data-craft>
                <strong>{craft.claim}</strong>
                <span>{craft.line}</span>
              </li>
            ))}
          </ul>
          {site.whatsappUrl ? (
            <a className="fa__link" data-action href={site.whatsappUrl} target="_blank" rel="noopener noreferrer">
              <span>{person.ctaLabel}</span> <span className="fa__arrow" aria-hidden="true">↗</span>
            </a>
          ) : null}
        </div>
        <LitEdge d="M0 100L100 0" />
      </div>
    </section>
  );
}
