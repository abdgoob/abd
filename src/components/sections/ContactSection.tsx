"use client";

import Image from "next/image";
import { useRef } from "react";
import { contact, site } from "@/data/site";
import { createWriter, easeOut, glide, lerp, seg } from "@/components/work/flagships/stage-loop";
import { LitEdge } from "./LitEdge";
import { useChapter } from "./use-chapter";
import "./finale.css";

const LEN = 130;
const LEAN = 102 / 273;
/** The loader's spectrum, top to bottom. */
const RAYS = ["#c8587a", "#c98a4e", "#c9b45e", "#4fa886", "#4f86c0", "#7d52c0"];

/** The statement in its three lines. The A of "make" is the glass A: its letter stays in the text, unpainted. */
const Lines = () => (
  <>
    <span className="fa-contact__line" data-line>
      Let&apos;s m<span className="fa-contact__a">a</span>ke it{" "}
    </span>
    <span className="fa-contact__line" data-line>impossible </span>
    <span className="fa-contact__line" data-line>to ignore.</span>
  </>
);

/** Contact: the house lights go down to one slit of light, which finds the glass A and lights the words. */
export function ContactSection() {
  const ref = useRef<HTMLElement>(null);

  useChapter(ref, LEN, (section) => {
    const { put } = createWriter();
    const one = (s: string) => section.querySelector<HTMLElement>(s);
    const all = (s: string) => Array.from(section.querySelectorAll<HTMLElement>(s));
    const words = one("[data-words]");
    const base = one("[data-base]");
    const lit = all("[data-lit]");
    const slot = one("[data-base] .fa-contact__a");
    const sets = [base, ...lit].map((el) => Array.from(el?.querySelectorAll<HTMLElement>("[data-line]") ?? []));
    const stage = one("[data-stage]");
    const edge = section.querySelector<SVGElement>("[data-edge]");
    const beam = one("[data-beam]");
    const glass = one("[data-glass]");
    const halo = one("[data-halo]");
    const fan = one("[data-fan]");
    const rays = all("[data-ray]");
    let w = 1;
    let h = 1;
    let ax = 0;
    let ay = 0;
    let left = 0;

    return {
      measure() {
        if (!words || !slot || !glass) return;
        // Layout positions, so the lines' own slide never feeds back into them.
        w = words.clientWidth;
        h = words.clientHeight;
        left = words.offsetLeft;
        const line = slot.offsetParent as HTMLElement;
        const x = line.offsetLeft + slot.offsetLeft;
        const y = line.offsetTop + slot.offsetTop;
        ax = left + x + slot.offsetWidth / 2;
        ay = words.offsetTop + y + slot.offsetHeight / 2;
        for (const el of [glass, halo, fan]) {
          put(el, "left", `${ax.toFixed(1)}px`);
          put(el, "top", `${ay.toFixed(1)}px`);
        }
        put(beam, "top", `${ay.toFixed(1)}px`);
        put(beam, "width", `${ax.toFixed(1)}px`);
        // The night comes up as the A's own peak: its point is above the letter.
        const peak = ((ax / Math.max(1, stage?.clientWidth ?? 1)) * 100).toFixed(2);
        edge?.querySelectorAll("path").forEach((p) => p.setAttribute("d", `M0 100L${peak} 0L100 100`));
      },
      render(s, ctx) {
        // Night rises over the person as a prism, and widens until it is the whole room.
        const slope = ctx.still ? 0 : ctx.h * (ctx.narrow ? 0.34 : 0.62) * (1 - glide(seg(ctx.raw, -66, -3)));
        put(stage, "clip-path", slope > 0 ? `polygon(${ax.toFixed(1)}px 0,100% ${slope.toFixed(1)}px,100% 100%,0 100%,0 ${slope.toFixed(1)}px)` : "none");
        put(edge, "height", `${slope.toFixed(1)}px`);
        put(edge, "visibility", slope > 0 ? "inherit" : "hidden");

        // Three lines slide into register from alternate sides.
        const settle = ctx.still ? 1 : easeOut(seg(s, -80, 4));
        const from = [-9, 13, -17];
        for (const set of sets) set.forEach((line, k) => put(line, "transform", `translate3d(${(from[k] * (1 - settle)).toFixed(2)}%,0,0)`));

        // Light travels in through the A, and on across the statement.
        const run = ctx.still ? 1 : glide(seg(s, -34, 66));
        const lean = h * LEAN;
        const front = lerp(-lean - left, w + lean * 1.4, run);
        put(base, "opacity", ctx.still ? "1" : "0.5");
        lit.forEach((layer, k) => {
          const x = front + (lit.length - 1 - k) * w * 0.02;
          put(layer, "visibility", run > 0 ? "inherit" : "hidden");
          put(layer, "clip-path", run >= 1 ? "none" : `polygon(-5% -20%,${(x + lean / 2).toFixed(1)}px -20%,${(x - lean / 2).toFixed(1)}px 120%,-5% 120%)`);
        });
        // The coloured edges stay behind the white, so at rest only white is left.
        const tip = front + left + lean / 2;
        const reached = seg(tip, 0, ax);
        put(beam, "transform", `scaleX(${reached.toFixed(4)})`);
        put(beam, "opacity", (0.95 * seg(run, 0, 0.02) * lerp(1, 0.5, seg(run, 0.8, 1))).toFixed(3));
        const hit = glide(seg(tip, ax * 0.86, ax * 1.25));
        put(glass, "opacity", lerp(ctx.still ? 1 : 0.5, 1, hit).toFixed(3));
        put(glass, "--turn", `${lerp(-34, 0, hit).toFixed(2)}deg`);
        put(halo, "opacity", (hit * 0.9).toFixed(3));
        const spread = seg(tip, ax, left + w + lean * 0.4);
        put(fan, "opacity", (seg(spread, 0, 0.12) * lerp(1, 0.42, seg(run, 0.82, 1))).toFixed(3));
        rays.forEach((ray, k) =>
          put(ray, "transform", `rotate(${((k - 1) * lerp(1.2, 3.4, spread) + lerp(-1, 2.6, run)).toFixed(3)}deg) scaleX(${easeOut(spread).toFixed(4)})`),
        );
        return "night";
      },
    };
  });

  return (
    <section ref={ref} id="contact" className="fa fa-contact" aria-labelledby="contact-title" data-anchor-flush="" style={{ "--len": LEN } as React.CSSProperties}>
      <div className="fa__stage fa-contact__stage" data-stage>
        <span className="fa-contact__halo" data-halo aria-hidden="true" />
        <span className="fa-contact__beam" data-beam aria-hidden="true" />
        <span className="fa-contact__fan" data-fan aria-hidden="true">
          {RAYS.map((color) => (
            <i key={color} data-ray style={{ "--ray": color } as React.CSSProperties} />
          ))}
        </span>

        <p className="fa__kicker fa-contact__kicker">{contact.kicker}</p>
        <div className="fa-contact__words" data-words>
          <h2 id="contact-title" data-base>
            <Lines />
          </h2>
          {["violet", "lilac", "white"].map((tint) => (
            <div key={tint} className={`fa-contact__lit fa-contact__lit--${tint}`} data-lit aria-hidden="true">
              <Lines />
            </div>
          ))}
        </div>
        <span className="fa-contact__glass" data-glass aria-hidden="true">
          <Image src="/media/hero/glass-a.webp" alt="" width={579} height={532} sizes="(max-width: 767px) 26vw, 18vw" />
        </span>

        <div className="contact-section__footer fa-contact__foot">
          <p>{contact.body}</p>
          <nav className="contact-section__actions" aria-label="Contact options">
            <a
              href={site.calendlyUrl}
              className="contact-section__action contact-section__action--primary"
              target="_blank"
              rel="noopener noreferrer"
              data-contact-action="calendly"
            >
              <span className="contact-section__action-label">{contact.primaryCtaLabel}</span>
              <span className="contact-section__action-arrow" aria-hidden="true">↗</span>
            </a>
            {site.whatsappUrl ? (
              <a
                href={site.whatsappUrl}
                className="contact-section__action contact-section__action--secondary"
                target="_blank"
                rel="noopener noreferrer"
                data-contact-action="whatsapp"
              >
                <span className="contact-section__action-label">{contact.secondaryCtaLabel}</span>
                <span className="contact-section__action-arrow" aria-hidden="true">↗</span>
              </a>
            ) : null}
          </nav>
        </div>
        <LitEdge d="M0 100L50 0L100 100" />
      </div>
    </section>
  );
}
