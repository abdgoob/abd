"use client"

import * as React from "react"
import * as THREE from "three"
import { buildTimeline, DEFAULT_BEATS, type PrismBeats, type Timeline } from "./prism-timeline"
import { buildGlassAGeometry, GLASS_COLORS, GLASS_FRAG_CHAPTER, GLASS_VERT, glassUniforms, OPENER } from "./glass-a"
import { GLASS_HANDOFF_VH } from "@/components/hero/hero-motion"

export { DEFAULT_BEATS, getPrismTrackLength, type PrismBeats } from "./prism-timeline"

/**
 * Prism Hero Scroll Showcase. MIT. Troy Lorents / AutomateFlows.
 * Adapted for the ABD portfolio: data-driven timeline, site tokens, no built-in header,
 * accessible carousel controls, WebGL context-loss handling and a fallback hook.
 *
 * A five-beat scroll story drawn on one WebGL canvas with real DOM text on top:
 * refractive prism opener, curved project carousel, inverted wipe with a statement,
 * a chromatic zoom through a word, and a 3D showcase of curved screens.
 *
 * - The component fills its parent's height. The parent sets the scroll track length
 *   (see `getPrismTrackLength`). The stage pins itself with `position: sticky`.
 * - Colors come from the host tokens (`--ink`, `--paper`, `--bronze`) with fallbacks.
 * - Honors `prefers-reduced-motion`: no spin, no parallax, no scramble, reduced distortion.
 * - Required dependency: `three`.
 *
 * Original component by Troy Lorents / AutomateFlows, released under the MIT License.
 * This adapted file remains under the same license and keeps this attribution.
 */

export type PrismProject = {
  /** Stable id, passed back to `onOpenCaseStudy`. */
  id: string
  /** Shown large, scrambles in when the card becomes active. */
  title: string
  category?: string
  description?: string
  tags?: string[]
  /** Image URL. Same origin, or must allow cross-origin use. */
  image?: string
  /** Any CSS color. Tints the backdrop while this project is active. Defaults to `accent`. */
  color?: string
  liveUrl?: string | null
  repoUrl?: string | null
}

export type PrismFeature = {
  id: string
  title: string
  category?: string
  body: string
  image?: string
  color?: string
  liveUrl?: string | null
}

export type PrismLabels = {
  carousel: string
  prev: string
  next: string
  allWork: string
  live: string
  repo: string
  caseStudy: string
  contact: string
  featured: string
  visit: string
  skip: string
  statement: string
}

export type PrismHeroScrollShowcaseProps = {
  /** Giant word behind the prism. */
  heroWord?: string
  /** Giant word the camera flies through, repeated behind the showcase. */
  portalWord?: string
  projects: PrismProject[]
  /** Lines revealed on the statement sheet (a dark prism room), one per line. */
  statement?: string[]
  statementNote?: string
  /** The glass A render that refracts the light on the statement sheet. */
  statementImage?: string
  /** Curved screens in the closing showcase. */
  featured?: PrismFeature[]
  /** Any CSS color for the prism, lit grid cells and scramble flash. */
  accent?: string
  beats?: Partial<PrismBeats>
  /** Strength of the colour-split and fisheye during the zoom. 0 to 1. */
  distortion?: number
  /** Film grain amount. 0 to 1. */
  grain?: number
  /** Idle spin speed of the prism. 0 to 1. */
  spinSpeed?: number
  fontFamily?: string
  labels?: Partial<PrismLabels>
  /** Target of the skip link and the "all work" control. */
  skipHref?: string
  /** Contact link shown on each project. Omitted when null. */
  contactHref?: string | null
  onOpenCaseStudy?: (id: string) => void
  /** Called when WebGL is unavailable or the context is lost for good. */
  onFallback?: () => void
  /** Called after the first frame renders. */
  onReady?: () => void
  /**
   * Warm-up progress, 0..1: shaders compiled, word textures drawn and uploaded, card images
   * decoded and uploaded. Reported whether or not the chapter is on screen, so a loader can
   * wait for it.
   */
  onWarmProgress?: (value: number) => void
  /** Called once everything above is ready and one full frame has been rendered off screen. */
  onWarm?: () => void
  className?: string
}


/** The statement sheet's spectrum, top to bottom (the loader's muted rays). */
const SPECTRUM = ["#c8587a", "#c98a4e", "#c9b45e", "#4fa886", "#4f86c0", "#7d52c0"]

const DEFAULT_LABELS: PrismLabels = {
  carousel: "Selected projects",
  prev: "Previous project",
  next: "Next project",
  allWork: "All projects",
  live: "View live site",
  repo: "Source",
  caseStudy: "Case study",
  contact: "Start something similar",
  featured: "Featured",
  visit: "Visit site",
  skip: "Skip to all projects",
  statement: "Approach",
}

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v)
const seg = (p: number, a: number, b: number) => clamp01((p - a) / (b - a))
const smooth = (t: number) => t * t * (3 - 2 * t)
const outCubic = (t: number) => 1 - Math.pow(1 - t, 3)
const inOutExpo = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t < 0.5 ? Math.pow(2, 20 * t - 10) / 2 : (2 - Math.pow(2, -20 * t + 10)) / 2)
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const cssOf = (c: THREE.Color) => `rgb(${Math.round(c.r * 255)},${Math.round(c.g * 255)},${Math.round(c.b * 255)})`
const pad2 = (n: number) => String(n).padStart(2, "0")

const VERT_UV = /* glsl */ `
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`

const VERT_SCREEN = /* glsl */ `
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`

const FRAG_BACKDROP = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform vec3 uBg, uGlow, uAccent, uInk;
uniform float uTime, uAspect, uLit, uGrid;
uniform vec2 uOffset;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main(){
  vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0);
  vec2 g = p * 9.0 + uOffset;
  vec2 id = floor(g);
  vec2 f = fract(g);
  vec2 fw = fwidth(g);
  vec2 l = 1.0 - smoothstep(vec2(0.0), fw * 1.6, min(f, 1.0 - f));
  float line = max(l.x, l.y);
  float r = length(p);
  float glow = exp(-r * r * 2.0);
  float t = floor(uTime * 0.55 + hash(id) * 8.0);
  float lit = step(0.80, hash(id + t * 0.37));
  float litMask = smoothstep(1.1, 0.1, r);
  vec2 gi = g + 0.5;
  vec2 cid = floor(gi);
  vec2 cf = fract(gi) - 0.5;
  float isP = step(0.88, hash(cid * 1.7 + 3.1));
  float px = (1.0 - smoothstep(0.0, fw.y * 1.4, abs(cf.y))) * step(abs(cf.x), 0.09);
  float py = (1.0 - smoothstep(0.0, fw.x * 1.4, abs(cf.x))) * step(abs(cf.y), 0.09);
  float plus = max(px, py) * isP;
  vec3 col = uBg;
  col = mix(col, uGlow, glow * 0.34);
  col = mix(col, uAccent, lit * litMask * uLit * (0.2 + 0.4 * hash(id + 9.0)));
  col = mix(col, uInk, clamp(line * 0.08 * uGrid, 0.0, 1.0));
  col = mix(col, uInk, clamp(plus * 0.6 * uGrid, 0.0, 1.0));
  gl_FragColor = vec4(col, 1.0);
}`

const FRAG_WORD = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D uMap;
uniform vec3 uColor;
uniform float uOpacity, uAspect, uCols;
float hash(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
void main(){
  vec2 g = vUv * vec2(uCols, uCols / uAspect);
  vec2 id = floor(g);
  vec2 f = fract(g);
  vec2 fw = fwidth(g);
  vec2 cut = smoothstep(vec2(0.0), fw * 1.5 + 0.012, min(f, 1.0 - f));
  float gap = cut.x * cut.y;
  vec2 uv = vUv + (vec2(hash(id), hash(id + 3.0)) - 0.5) * 0.006;
  float a = texture2D(uMap, uv).a;
  float shade = 0.72 + 0.28 * hash(id + 7.0);
  float drop = hash(id + 5.0) < 0.07 ? 0.25 : 1.0;
  gl_FragColor = vec4(uColor, a * uOpacity * shade * mix(0.55, 1.0, gap) * drop);
}`

const VERT_CARD = /* glsl */ `
varying vec2 vUv;
uniform float uTheta, uR, uVel;
void main(){
  vUv = uv;
  float a = uTheta + position.x / uR;
  vec3 p = vec3(uR * sin(a), position.y, uR * (1.0 - cos(a)));
  p.x += uVel * position.y * 0.3;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`

const FRAG_CARD = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D uMap;
uniform vec3 uFade, uInk;
uniform float uImgAspect, uPlaneAspect, uAlpha, uDim, uVel;
void main(){
  float r = uPlaneAspect / uImgAspect;
  vec2 s = r > 1.0 ? vec2(1.0, 1.0 / r) : vec2(r, 1.0);
  vec2 uv = (vUv - 0.5) * s + 0.5;
  float sp = uVel * 0.05;
  vec3 c = vec3(0.0);
  for (int i = 0; i < 5; i++) {
    float t = float(i) / 4.0 - 0.5;
    vec2 o = vec2(t * sp * 1.2, 0.0);
    c.r += texture2D(uMap, uv + o + vec2(sp, 0.0)).r;
    c.g += texture2D(uMap, uv + o).g;
    c.b += texture2D(uMap, uv + o - vec2(sp, 0.0)).b;
  }
  c /= 5.0;
  c = mix(uFade, c, uDim);
  vec2 e = min(vUv, 1.0 - vUv);
  float border = 1.0 - smoothstep(0.0, 0.006, min(e.x * uPlaneAspect, e.y));
  c = mix(c, uInk, border * 0.3);
  gl_FragColor = vec4(c, uAlpha);
}`

const FRAG_POST = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D tDiffuse;
uniform float uCA, uFish, uTime, uGrain;
float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main(){
  vec2 c = vUv - 0.5;
  float r2 = dot(c, c);
  vec2 uvd = 0.5 + c * (1.0 + uFish * (r2 - 0.28));
  vec2 dir = c * uCA * (0.6 + 2.4 * r2);
  vec3 acc = vec3(0.0);
  vec3 ws = vec3(0.0);
  for (int i = 0; i < 9; i++) {
    float t = float(i) / 8.0;
    vec3 w = vec3(1.0 - t, 1.0 - abs(2.0 * t - 1.0), t);
    w *= w;
    acc += texture2D(tDiffuse, uvd + dir * (t - 0.5) * 2.0).rgb * w;
    ws += w;
  }
  vec3 col = acc / ws;
  col *= 1.0 - 0.3 * r2;
  col += (hash(gl_FragCoord.xy + uTime * 60.0) - 0.5) * uGrain;
  gl_FragColor = vec4(col, 1.0);
}`

const CSS = `
.psx{--psx-bg:var(--ink,#171510);--psx-fg:var(--paper,#f7f5ef);--psx-muted:var(--sand,#bcb097);--psx-pri:var(--bronze,#826f50);--psx-pri-fg:var(--paper,#f7f5ef);position:relative;width:100%;height:100%;background:var(--psx-bg);color:var(--psx-fg);font-family:var(--psx-font);-webkit-font-smoothing:antialiased}
.psx *{box-sizing:border-box}
.psx-label{font-size:.66rem;font-weight:700;letter-spacing:.01em;text-transform:uppercase;line-height:1.2}
.psx-stage{position:sticky;top:0;height:100vh;height:100svh;width:100%;overflow:hidden;background:var(--psx-bg)}
.psx-canvas{position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;opacity:0;transition:opacity .8s ease}
.psx[data-ready="true"] .psx-canvas{opacity:1}
.psx-probe{position:absolute;width:0;height:0;visibility:hidden;pointer-events:none}
.psx-skip{position:absolute;left:var(--page-pad,20px);top:calc(var(--header-height,4.6rem) + .5rem);z-index:6;padding:.6rem .8rem;background:var(--psx-fg);color:var(--psx-bg);transform:translateY(-200%);opacity:0;transition:transform .2s ease,opacity .2s ease}
.psx-skip:focus{transform:none;opacity:1}
.psx-sheet{position:absolute;inset:0;background:#0f0a16;color:#e6e0ea;transform:translate3d(0,100%,0);visibility:hidden;will-change:transform,clip-path;overflow:hidden}
/* The room's light lives on its own layer: painted once, never again while the sheet wipes. */
.psx-sheet__room{position:absolute;inset:0;background:radial-gradient(55% 60% at 72% 50%,rgba(110,50,170,.16),transparent 70%),radial-gradient(120% 90% at 50% 45%,#191022 0%,#0f0a16 60%,#08060c 100%);will-change:transform;pointer-events:none}
.psx-prism{position:absolute;right:clamp(24px,7vw,140px);top:50%;width:min(30vw,440px);aspect-ratio:321/297;transform:translateY(-50%);pointer-events:none}
.psx-prism__halo{position:absolute;inset:-30% -25%;border-radius:50%;background:radial-gradient(closest-side,rgba(120,60,190,.3),rgba(120,60,190,.08) 55%,transparent);opacity:.35;will-change:opacity}
.psx-prism__floor{position:absolute;left:8%;right:8%;bottom:-14%;height:16%;border-radius:50%;background:radial-gradient(closest-side,rgba(150,110,210,.3),rgba(150,110,210,.07) 60%,transparent)}
.psx-prism__beam{position:absolute;top:58%;right:83%;width:100vw;height:1px;background:linear-gradient(90deg,transparent 76%,rgba(236,230,244,.3) 90%,rgba(236,230,244,.8));box-shadow:0 0 8px rgba(200,175,235,.25);transform:rotate(-7deg);transform-origin:100% 50%}
.psx-prism__inner{position:absolute;top:58%;left:17%;width:45%;height:2px;background:linear-gradient(90deg,rgba(240,234,246,.8),rgba(200,178,228,.55) 60%,rgba(200,178,228,.2));box-shadow:0 0 8px rgba(200,178,228,.35);transform:rotate(-6.7deg);transform-origin:0 50%;opacity:0;will-change:opacity}
.psx-prism__spectrum{position:absolute;top:50%;left:62%;width:46vw;height:0}
.psx-prism__spectrum i{position:absolute;top:0;left:0;width:100%;height:2px;margin-top:-1px;background:linear-gradient(90deg,var(--ray),color-mix(in srgb,var(--ray) 35%,transparent) 70%,transparent);box-shadow:0 0 6px color-mix(in srgb,var(--ray) 35%,transparent);opacity:.8;transform-origin:0 50%;transform:rotate(calc(-4deg + var(--i) * 2.6deg)) scaleX(.002);will-change:transform}
.psx-prism__glass{position:absolute;inset:4.04% 3.74%;will-change:transform}
.psx-prism__glass img{position:absolute;inset:-18%;width:136%;height:136%;object-fit:contain;filter:drop-shadow(0 1.2rem 2.4rem rgba(60,20,110,.4)) brightness(.88) saturate(.9);user-select:none}
.psx-copy{position:absolute;will-change:opacity;left:clamp(20px,9vw,180px);top:50%;transform:translateY(-50%);display:flex;flex-direction:column;align-items:flex-start;gap:.04em;max-width:min(calc(100% - 40px),56vw);font-size:clamp(2.4rem,5.2vw,6.2rem)}
.psx-kicker{margin:0 0 1.6rem;font-size:.66rem;color:#a68bc4}
.psx-line{position:relative;display:block;width:fit-content}
.psx-line__text{position:relative;display:block;padding:.02em .06em .12em 0;font-weight:800;letter-spacing:-.065em;line-height:.92;color:transparent;clip-path:inset(0 100% 0 0);isolation:isolate}
.psx-line__text::before,.psx-line__text::after{content:attr(data-text);content:attr(data-text) / "";position:absolute;inset:0;padding:inherit}
.psx-line__text::before{z-index:-1;color:#1c1028;text-shadow:0 .01em 0 #2a1a3c,0 .02em 0 #251636,0 .03em 0 #1f1230,0 .05em .06em rgba(0,0,0,.45),0 .12em .3em rgba(90,40,150,.35)}
.psx-line__text::after{background:linear-gradient(180deg,#f3eef7 0%,#d6c9e4 48%,#9c80c0 100%);-webkit-background-clip:text;background-clip:text;color:transparent}
.psx-line__track{position:absolute;inset:0;transform:translate3d(0,0,0);pointer-events:none;will-change:transform}
.psx-line__edge{position:absolute;left:-1px;top:8%;bottom:14%;width:3px;background:linear-gradient(180deg,#c8587a,#c98a4e,#c9b45e,#4fa886,#4f86c0,#7d52c0);box-shadow:0 0 14px rgba(190,160,235,.7),0 0 3px #fff;opacity:0}
.psx-note{margin:1.4rem 0 0;font-size:clamp(.95rem,1.2vw,1.2rem);letter-spacing:-.025em;line-height:1.35;color:#9d8fb2;max-width:34rem;opacity:0}
.psx-ticks{position:absolute;left:clamp(14px,2.4vw,38px);top:22%;height:26%;width:60px;z-index:4;font-size:.56rem;font-weight:700;letter-spacing:.02em;transition:color .35s ease;pointer-events:none}
.psx-ticks i{position:absolute;left:0;height:1px;width:7px;background:currentColor;opacity:.45}
.psx-ticks i.big{width:13px;opacity:.9}
.psx-ticks b{position:absolute;left:0;top:0;width:18px;height:2px;background:currentColor;will-change:transform}
.psx-gizmo{will-change:opacity;position:absolute;right:var(--page-pad,24px);top:calc(var(--header-height,4.6rem) + 3rem);z-index:4;display:flex;flex-direction:column;align-items:center;gap:8px;font-size:.56rem;font-weight:700;letter-spacing:.02em;text-transform:uppercase}
.psx-gizmo svg{width:62px;height:62px;cursor:grab;touch-action:none;overflow:visible}
.psx-gizmo svg:active{cursor:grabbing}
.psx-gizmo path{fill:none;stroke:currentColor;stroke-width:1.1}
.psx a:focus-visible,.psx button:focus-visible,.psx-gizmo svg:focus-visible{outline:2px solid currentColor;outline-offset:4px}
.psx-meta{will-change:opacity;position:absolute;left:var(--page-pad,24px);bottom:clamp(28px,7vh,80px);z-index:4;opacity:0;visibility:hidden;width:min(calc(100% - 2 * var(--page-pad,24px)),36rem);text-shadow:0 0 18px var(--psx-bg),0 0 4px var(--psx-bg)}
.psx-count{display:flex;align-items:center;flex-wrap:wrap;gap:6px 14px}
.psx-count span:first-child{font-variant-numeric:tabular-nums}
.psx-count em{font-style:normal;color:var(--psx-muted)}
.psx-title{margin:12px 0 10px;font-weight:800;letter-spacing:-.06em;line-height:.86;font-size:clamp(2.4rem,5vw,5.4rem);text-transform:uppercase;min-height:.86em}
.psx-desc{margin:0 0 14px;font-size:clamp(.9rem,1.05vw,1.08rem);letter-spacing:-.02em;line-height:1.34;max-width:30rem;color:color-mix(in srgb,var(--psx-fg) 86%,transparent)}
.psx-tags{display:flex;flex-wrap:wrap;gap:6px;list-style:none;margin:0 0 18px;padding:0}
.psx-tags li{font-size:.58rem;font-weight:700;text-transform:uppercase;letter-spacing:.01em;border:1px solid color-mix(in srgb,var(--psx-fg) 30%,transparent);background:color-mix(in srgb,var(--psx-bg) 60%,transparent);padding:5px 8px;opacity:0;text-shadow:none;animation:psx-up .45s cubic-bezier(.2,.7,.2,1) forwards}
@keyframes psx-up{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
.psx-actions{display:flex;flex-wrap:wrap;gap:8px}
.psx-actions a,.psx-actions button,.psx-nav button,.psx-nav a{display:inline-flex;align-items:center;gap:.45em;padding:.72rem .95rem;border:1px solid color-mix(in srgb,var(--psx-fg) 36%,transparent);background:color-mix(in srgb,var(--psx-bg) 55%,transparent);color:inherit;font:inherit;text-transform:inherit;text-decoration:none;cursor:pointer;text-shadow:none;transition:background .25s,color .25s,border-color .25s}
.psx-actions a:hover,.psx-actions button:hover,.psx-nav button:hover,.psx-nav a:hover{background:var(--psx-fg);color:var(--psx-bg);border-color:var(--psx-fg)}
.psx-actions .is-primary{background:var(--psx-fg);color:var(--psx-bg);border-color:var(--psx-fg)}
.psx-actions .is-primary:hover{background:var(--psx-pri);border-color:var(--psx-pri);color:var(--psx-pri-fg)}
.psx-nav{will-change:opacity;position:absolute;right:var(--page-pad,24px);bottom:clamp(28px,7vh,80px);z-index:4;display:flex;gap:8px;opacity:0;visibility:hidden}
.psx-nav button[disabled]{opacity:.35;cursor:default;pointer-events:none}
.psx-svc{will-change:opacity;position:absolute;right:var(--page-pad,24px);top:50%;transform:translateY(-50%);z-index:4;width:min(40vw,28rem);padding:clamp(1.1rem,1.8vw,1.8rem);background:color-mix(in srgb,var(--psx-bg) 74%,transparent);border:1px solid color-mix(in srgb,var(--psx-fg) 14%,transparent);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);opacity:0;visibility:hidden;text-align:left}
.psx-svc>*{animation:psx-rise .5s cubic-bezier(.2,.7,.2,1) both}
.psx-svc>*:nth-child(2){animation-delay:.06s}.psx-svc>*:nth-child(3){animation-delay:.12s}.psx-svc>*:nth-child(4){animation-delay:.18s}.psx-svc>*:nth-child(5){animation-delay:.24s}
@keyframes psx-rise{from{opacity:0;transform:translateY(24px)}to{opacity:1;transform:none}}
.psx-badge{display:inline-block;border:1px solid color-mix(in srgb,var(--psx-fg) 50%,transparent);padding:5px 9px;margin-bottom:20px;text-shadow:none}
.psx-svc h3{margin:0 0 8px;font-weight:800;font-size:clamp(2rem,3.4vw,3.6rem);letter-spacing:-.06em;line-height:.88;text-transform:uppercase}
.psx-svc .psx-cat{margin:0 0 16px;color:var(--psx-muted)}
.psx-svc p.psx-body{margin:0 0 20px;font-size:clamp(.9rem,1vw,1.02rem);letter-spacing:-.02em;line-height:1.4}
.psx-sr{position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
@media (hover:none),(pointer:coarse){
  .psx-svc{-webkit-backdrop-filter:none;backdrop-filter:none;background:color-mix(in srgb,var(--psx-bg) 90%,transparent)}
}
@media (max-width:760px){
  .psx-gizmo,.psx-ticks{display:none}
  .psx-copy{left:20px;top:auto;bottom:12svh;transform:none;max-width:calc(100% - 40px);font-size:clamp(2.4rem,11vw,3.6rem)}
  .psx-prism{right:auto;left:50%;top:calc(var(--header-height,4.6rem) + 4svh);width:min(48vw,30svh);transform:translateX(-50%)}
  .psx-prism__spectrum{width:60vw}
  .psx-meta{bottom:84px}
  .psx-title{font-size:clamp(2.1rem,11vw,3.2rem)}
  .psx-desc{display:none}
  .psx-actions a,.psx-actions button{flex:1 1 auto;justify-content:center}
  .psx-nav{left:var(--page-pad,16px);right:var(--page-pad,16px);bottom:24px}
  .psx-nav>*{flex:1 1 0;justify-content:center}
  .psx-svc{right:var(--page-pad,16px);left:var(--page-pad,16px);width:auto;top:auto;bottom:24px;transform:none}
  .psx-badge{margin-bottom:12px}
  .psx-svc p.psx-body{display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
  .psx-tri{right:-10%;width:80vw;opacity:.22}
}
@media (prefers-reduced-motion:reduce){
  .psx-tri{animation:none}
  .psx-tags li,.psx-svc>*{animation-duration:.01s;animation-delay:0s}
}
`

const SCRAMBLE = "ABCDEFGHJKLMNPQRSTUVWXYZ0123456789#/_<>"

function scrambleText(el: HTMLElement, text: string, duration: number) {
  const start = performance.now()
  let id = 0
  el.style.color = "var(--psx-accent)"
  const tick = (now: number) => {
    const t = clamp01((now - start) / duration)
    const n = Math.floor(t * text.length)
    let out = text.slice(0, n)
    for (let i = n; i < text.length; i++) out += text[i] === " " ? " " : SCRAMBLE[(Math.random() * SCRAMBLE.length) | 0]
    el.textContent = out
    if (t < 1) id = requestAnimationFrame(tick)
    else { el.textContent = text; el.style.color = "" }
  }
  id = requestAnimationFrame(tick)
  return () => { cancelAnimationFrame(id); el.textContent = text; el.style.color = "" }
}

function drawWord(canvas: HTMLCanvasElement, text: string, font: string, rows = 1) {
  const ctx = canvas.getContext("2d")
  if (!ctx) return
  const { width: w, height: h } = canvas
  ctx.clearRect(0, 0, w, h)
  ctx.fillStyle = "#fff"
  ctx.textBaseline = "middle"
  const word = text.toUpperCase()
  if (!word) return
  if (rows === 1) {
    let size = h * 0.98
    ctx.font = `800 ${size}px ${font}`
    const m = ctx.measureText(word).width
    if (m > w * 0.97) size *= (w * 0.97) / m
    ctx.font = `800 ${size}px ${font}`
    ctx.textAlign = "center"
    ctx.fillText(word, w / 2, h * 0.53)
    return
  }
  const rowH = h / rows
  const size = rowH * 0.92
  ctx.font = `800 ${size}px ${font}`
  ctx.textAlign = "left"
  const step = ctx.measureText(word).width + size * 0.35
  for (let r = 0; r < rows; r++) {
    for (let x = -step + ((r % 2) * step) / 2; x < w + step; x += step) ctx.fillText(word, x, rowH * (r + 0.54))
  }
}

function drawPlaceholder(canvas: HTMLCanvasElement, color: string, base: string, seed: number) {
  const ctx = canvas.getContext("2d")
  if (!ctx) return
  const { width: w, height: h } = canvas
  const g = ctx.createLinearGradient(0, 0, w, h)
  g.addColorStop(0, color)
  g.addColorStop(1, base)
  ctx.fillStyle = g
  ctx.fillRect(0, 0, w, h)
  for (let i = 0; i < 7; i++) {
    const x = (seed * 97 + i * 151) % w
    const y = (seed * 53 + i * 89) % h
    const r = 40 + ((seed * 31 + i * 47) % 120)
    const rg = ctx.createRadialGradient(x, y, 0, x, y, r)
    rg.addColorStop(0, "rgba(255,255,255,.35)")
    rg.addColorStop(1, "rgba(255,255,255,0)")
    ctx.fillStyle = rg
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
  }
}

const DEFAULT_STATEMENT: string[] = []
const NO_FEATURES: PrismFeature[] = []

export function PrismHeroScrollShowcase({
  heroWord = "WORK",
  portalWord = "FEATURED",
  projects,
  statement = DEFAULT_STATEMENT,
  statementNote,
  statementImage,
  featured = NO_FEATURES,
  accent = "var(--bronze, #826f50)",
  beats,
  distortion = 1,
  grain = 0.3,
  spinSpeed = 0.4,
  fontFamily = 'Helvetica, "Helvetica Neue", Arial, sans-serif',
  labels: labelsProp,
  skipHref = "#all-work",
  contactHref = null,
  onOpenCaseStudy,
  onFallback,
  onReady,
  onWarmProgress,
  onWarm,
  className,
}: PrismHeroScrollShowcaseProps) {
  const rootRef = React.useRef<HTMLElement>(null)
  const stageRef = React.useRef<HTMLDivElement>(null)
  const canvasRef = React.useRef<HTMLCanvasElement>(null)
  const sheetRef = React.useRef<HTMLDivElement>(null)
  const copyRef = React.useRef<HTMLDivElement>(null)
  const noteRef = React.useRef<HTMLParagraphElement>(null)
  const tickRef = React.useRef<HTMLElement>(null)
  const gizmoRef = React.useRef<HTMLDivElement>(null)
  const gizmoSvgRef = React.useRef<SVGSVGElement>(null)
  const metaRef = React.useRef<HTMLDivElement>(null)
  const navRef = React.useRef<HTMLDivElement>(null)
  const svcRef = React.useRef<HTMLDivElement>(null)
  const titleRef = React.useRef<HTMLHeadingElement>(null)

  const [active, setActive] = React.useState(0)
  const [screen, setScreen] = React.useState(0)

  const labels = React.useMemo(() => ({ ...DEFAULT_LABELS, ...labelsProp }), [labelsProp])
  const beatsKey = JSON.stringify(beats ?? {})
  const timeline = React.useMemo<Timeline>(
    () => buildTimeline(projects.length, featured.length, statement.length, { ...DEFAULT_BEATS, ...(JSON.parse(beatsKey) as Partial<PrismBeats>) }),
    [projects.length, featured.length, statement.length, beatsKey],
  )

  const live = React.useRef({ accent, distortion, grain, spinSpeed, heroWord, portalWord, timeline, onFallback, onReady, onWarmProgress, onWarm })
  React.useLayoutEffect(() => {
    live.current = { accent, distortion, grain, spinSpeed, heroWord, portalWord, timeline, onFallback, onReady, onWarmProgress, onWarm }
  })

  const project = projects[Math.min(active, projects.length - 1)]
  const feature = featured[Math.min(screen, featured.length - 1)]

  React.useEffect(() => {
    const t = titleRef.current
    if (!t || !project) return
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      t.textContent = project.title
      return
    }
    return scrambleText(t, project.title, 650)
  }, [project])

  const goTo = React.useCallback(
    (index: number) => {
      const root = rootRef.current
      const stage = stageRef.current
      if (!root || !stage) return
      const i = Math.max(0, Math.min(projects.length - 1, index))
      const span = root.offsetHeight - stage.clientHeight
      const top = root.getBoundingClientRect().top + window.scrollY + timeline.projectAt(i) * span + 2
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
      window.dispatchEvent(new CustomEvent("portfolio:scroll-to", { detail: { top, immediate: reduce } }))
    },
    [projects.length, timeline],
  )

  const onCarouselKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowRight") { e.preventDefault(); goTo(active + 1) }
    else if (e.key === "ArrowLeft") { e.preventDefault(); goTo(active - 1) }
  }

  React.useEffect(() => {
    const root = rootRef.current
    const stage = stageRef.current
    const canvas = canvasRef.current
    const sheet = sheetRef.current
    if (!root || !stage || !canvas || !sheet) return

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    const small = window.matchMedia("(max-width: 760px), (pointer: coarse)").matches
    const N = Math.max(1, projects.length)
    const S = Math.max(1, featured.length)

    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: "high-performance" })
    } catch {
      live.current.onFallback?.()
      return
    }

    const disposables: { dispose: () => void }[] = []
    const textures: THREE.Texture[] = []
    let dead = false
    let contextLost = false
    // GPU uploads are queued and done one per frame (even while the chapter is off screen),
    // so neither start-up nor a card decoding mid-scroll ever uploads several large textures
    // in a single frame.
    const uploads: Array<{ tex: THREE.Texture; then?: () => void }> = []
    const queueUpload = (tex: THREE.Texture, then?: () => void) => {
      uploads.push({ tex, then })
      warmTotal++
    }
    // Warm-up bookkeeping (see onWarmProgress): every queued upload and every card image is a
    // unit of work, plus the shader compile and the first word drawing.
    let warmTotal = 2
    let warmDone = 0
    let warmSent = -1
    let warmed = false
    let wordsReady = false
    let pendingImages = 0
    const mountedAt = performance.now()
    // The host page's entrance (portfolio:hero-intro-phase .. portfolio:loader-complete) must
    // stay smooth: uploads still queued then (only on a device too slow to finish them behind
    // the loader) wait until it is over, as each one decodes an image on the main thread.
    let entrance = false
    const onIntroPhase = () => { entrance = document.body.dataset.experienceReady !== "true" }
    const onEntranceDone = () => { entrance = false }
    window.addEventListener("portfolio:hero-intro-phase", onIntroPhase)
    window.addEventListener("portfolio:loader-complete", onEntranceDone)
    let lostTimer = 0

    // Theme colors, read from CSS so any color format and any host token works.
    const probe = document.createElement("span")
    probe.className = "psx-probe"
    stage.appendChild(probe)
    const px = document.createElement("canvas")
    px.width = px.height = 1
    const pctx = px.getContext("2d", { willReadFrequently: true })
    const readColor = (css: string, into: THREE.Color) => {
      probe.style.color = ""
      probe.style.color = css
      const resolved = getComputedStyle(probe).color
      if (pctx) {
        pctx.clearRect(0, 0, 1, 1)
        pctx.fillStyle = "#000"
        pctx.fillStyle = resolved
        pctx.fillRect(0, 0, 1, 1)
        const d = pctx.getImageData(0, 0, 1, 1).data
        into.setRGB(d[0] / 255, d[1] / 255, d[2] / 255)
      }
      return into
    }
    const BG = new THREE.Color()
    const INK = new THREE.Color()
    const ACCENT = new THREE.Color()
    const projectColors = projects.map(() => new THREE.Color())
    const svcColors = featured.map(() => new THREE.Color())
    let accentCss = ""
    const placeholders: { canvas: HTMLCanvasElement; tex: THREE.CanvasTexture; color: THREE.Color; seed: number }[] = []
    const readTheme = () => {
      readColor("var(--psx-bg)", BG)
      readColor("var(--psx-fg)", INK)
      accentCss = live.current.accent
      readColor(accentCss, ACCENT)
      projects.forEach((p, i) => readColor(p.color ?? accentCss, projectColors[i]))
      featured.forEach((s, i) => readColor(s.color ?? accentCss, svcColors[i]))
      renderer.setClearColor(BG, 1)
      for (const ph of placeholders) {
        drawPlaceholder(ph.canvas, cssOf(ph.color), cssOf(BG), ph.seed)
        ph.tex.needsUpdate = true
      }
    }

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100)
    camera.position.set(0, 0, 8)
    const world = new THREE.Group()
    scene.add(world)

    // Backdrop
    const backdropMat = new THREE.ShaderMaterial({
      vertexShader: VERT_SCREEN,
      fragmentShader: FRAG_BACKDROP,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        uBg: { value: new THREE.Color() }, uGlow: { value: new THREE.Color() }, uAccent: { value: new THREE.Color() }, uInk: { value: INK },
        uTime: { value: 0 }, uAspect: { value: 1 }, uLit: { value: 1 }, uGrid: { value: 1 },
        uOffset: { value: new THREE.Vector2() },
      },
    })
    const screenGeo = new THREE.PlaneGeometry(2, 2)
    const backdrop = new THREE.Mesh(screenGeo, backdropMat)
    backdrop.frustumCulled = false
    backdrop.renderOrder = -10
    scene.add(backdrop)
    disposables.push(backdropMat, screenGeo)

    // Word planes
    const unitPlane = new THREE.PlaneGeometry(1, 1)
    disposables.push(unitPlane)
    const makeWord = (w: number, h: number, cols: number, color: THREE.Color) => {
      const c = document.createElement("canvas")
      c.width = w
      c.height = h
      const tex = new THREE.CanvasTexture(c)
      tex.anisotropy = 4
      textures.push(tex)
      const mat = new THREE.ShaderMaterial({
        vertexShader: VERT_UV,
        fragmentShader: FRAG_WORD,
        transparent: true,
        depthWrite: false,
        uniforms: { uMap: { value: tex }, uColor: { value: color }, uOpacity: { value: 1 }, uAspect: { value: w / h }, uCols: { value: cols } },
      })
      disposables.push(mat)
      return { canvas: c, tex, mat, mesh: new THREE.Mesh(unitPlane, mat), aspect: w / h }
    }

    const wordW = small ? 1024 : 2048
    const hero = makeWord(wordW, Math.round(wordW * 0.293), 18, INK)
    hero.mesh.position.set(0, 0, -1.2)
    const heroGroup = new THREE.Group()
    heroGroup.add(hero.mesh)
    world.add(heroGroup)

    const ghost = makeWord(wordW, Math.round(wordW * 0.176), 40, INK)
    ghost.mesh.position.set(0.4, -1.75, -1)
    ghost.mesh.scale.set(8.4, 8.4 / ghost.aspect, 1)
    // One pre-rendered, pre-uploaded title texture per project: switching projects only
    // swaps a uniform instead of redrawing and re-uploading a large canvas mid-scroll.
    const ghostTitles = projects.map(() => {
      const c = document.createElement("canvas")
      c.width = ghost.canvas.width
      c.height = ghost.canvas.height
      const tex = new THREE.CanvasTexture(c)
      tex.anisotropy = 4
      textures.push(tex)
      return { canvas: c, tex }
    })
    const showGhost = (i: number) => {
      const g = ghostTitles[i]
      if (g) ghost.mat.uniforms.uMap.value = g.tex
    }

    const portal = makeWord(wordW, Math.round(wordW * 0.215), 22, INK)
    const portalGroup = new THREE.Group()
    portalGroup.add(portal.mesh)
    world.add(portalGroup)

    const wallColor = new THREE.Color()
    // The wall sits far back and is mostly out of focus: a smaller texture is plenty.
    const wallW = small ? 768 : 1024
    const wall = makeWord(wallW, wallW, 26, wallColor)
    wall.mesh.position.set(6, 0, -9)
    wall.mesh.scale.set(46, 46, 1)

    let drawnHero = ""
    let drawnPortal = ""
    const redrawWords = () => {
      drawnHero = live.current.heroWord
      drawnPortal = live.current.portalWord
      drawWord(hero.canvas, drawnHero, fontFamily)
      drawWord(portal.canvas, drawnPortal, fontFamily)
      drawWord(wall.canvas, drawnPortal, fontFamily, 5)
      hero.tex.needsUpdate = portal.tex.needsUpdate = wall.tex.needsUpdate = true
      queueUpload(hero.tex)
      queueUpload(portal.tex)
      queueUpload(wall.tex)
      ghostTitles.forEach((g, i) => {
        drawWord(g.canvas, projects[i]?.title ?? "", fontFamily)
        g.tex.needsUpdate = true
        queueUpload(g.tex)
      })
      showGhost(activeIdx)
    }

    // The opener's glass A: the same letter as the hero's. The hero's A flies here and hands
    // over (see HeroVisual), so this one fades in, at rest, as the chapter pins.
    const prismGeo = buildGlassAGeometry()
    const prismMat = new THREE.ShaderMaterial({
      vertexShader: GLASS_VERT,
      fragmentShader: GLASS_FRAG_CHAPTER,
      uniforms: {
        ...glassUniforms(GLASS_COLORS.night),
        tBack: { value: null },
        uRes: { value: new THREE.Vector2(1, 1) },
        uAlpha: { value: 0 },
      },
    })
    const prism = new THREE.Mesh(prismGeo, prismMat)
    prism.scale.setScalar(OPENER.scale)
    const prismGroup = new THREE.Group()
    prismGroup.add(prism)
    world.add(prismGroup)
    disposables.push(prismGeo, prismMat)
    const userQ = new THREE.Quaternion()
    const spinQ = new THREE.Quaternion()
    const identQ = new THREE.Quaternion()
    const Y = new THREE.Vector3(0, 1, 0)
    let resetting = false
    let spinAngle = 0

    // Cards
    const loader = new THREE.TextureLoader()
    loader.setCrossOrigin("anonymous")
    const CARD_W = 4.4
    const CARD_H = 2.6
    const cardGeo = new THREE.PlaneGeometry(CARD_W, CARD_H, 36, 1)
    disposables.push(cardGeo)
    const makeCard = (image: string | undefined, color: THREE.Color, seed: number, radius: number) => {
      const pc = document.createElement("canvas")
      pc.width = 640
      pc.height = 400
      const ph = new THREE.CanvasTexture(pc)
      textures.push(ph)
      placeholders.push({ canvas: pc, tex: ph, color, seed })
      const mat = new THREE.ShaderMaterial({
        vertexShader: VERT_CARD,
        fragmentShader: FRAG_CARD,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: {
          uMap: { value: ph }, uFade: { value: BG }, uInk: { value: INK }, uImgAspect: { value: 1.6 }, uPlaneAspect: { value: CARD_W / CARD_H },
          uAlpha: { value: 0 }, uDim: { value: 1 }, uVel: { value: 0 }, uTheta: { value: 0 }, uR: { value: radius },
        },
      })
      disposables.push(mat)
      if (image) {
        pendingImages++
        warmTotal++
        const settle = () => { pendingImages--; warmDone++ }
        loader.load(image, (tex) => {
          if (dead) { tex.dispose(); return }
          tex.anisotropy = 4
          textures.push(tex)
          // Decode off the main thread, then upload to the GPU ahead of time (queued, one per
          // frame), so a card never stalls the frame in which it first scrolls into view.
          const img = tex.image as HTMLImageElement
          const decoded = typeof img.decode === "function" ? img.decode().catch(() => undefined) : Promise.resolve()
          decoded.then(() => {
            if (dead) return
            queueUpload(tex, () => {
              mat.uniforms.uMap.value = tex
              mat.uniforms.uImgAspect.value = img.naturalWidth / img.naturalHeight || 1.6
            })
            settle()
          })
        }, undefined, () => { if (!dead) settle() })
      }
      const mesh = new THREE.Mesh(cardGeo, mat)
      mesh.frustumCulled = false
      return { mesh, mat }
    }

    const carousel = new THREE.Group()
    carousel.add(ghost.mesh)
    const cards = projects.map((p, i) => makeCard(p.image, projectColors[i], i + 1, 8))
    cards.forEach((c, i) => { c.mesh.renderOrder = 2 + i; carousel.add(c.mesh) })
    world.add(carousel)
    const STEP = 0.62

    // Showcase
    const showcase = new THREE.Group()
    showcase.add(wall.mesh)
    const screenPos = featured.map((_, i) => new THREE.Vector3(-1.3 + i * 8.6, -0.15 * i, -3.2 * i))
    if (!screenPos.length) screenPos.push(new THREE.Vector3(-1.3, 0, 0))
    const screens = featured.map((s, i) => {
      const c = makeCard(s.image, svcColors[i], i + 21, 7)
      c.mesh.position.copy(screenPos[i])
      c.mesh.rotation.y = i % 2 ? -0.3 : 0.22
      c.mesh.scale.setScalar(1.08)
      c.mesh.renderOrder = 3
      showcase.add(c.mesh)
      return c
    })
    world.add(showcase)

    // Post
    const rtOpts = { depthBuffer: true, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }
    const rtBack = new THREE.WebGLRenderTarget(2, 2, rtOpts)
    const rtMain = new THREE.WebGLRenderTarget(2, 2, { ...rtOpts, samples: small ? 0 : 4 })
    const postMat = new THREE.ShaderMaterial({
      vertexShader: VERT_SCREEN,
      fragmentShader: FRAG_POST,
      depthTest: false,
      depthWrite: false,
      uniforms: { tDiffuse: { value: rtMain.texture }, uCA: { value: 0 }, uFish: { value: 0 }, uTime: { value: 0 }, uGrain: { value: 0 } },
    })
    const postScene = new THREE.Scene()
    const postQuad = new THREE.Mesh(screenGeo, postMat)
    postQuad.frustumCulled = false
    postScene.add(postQuad)
    const postCam = new THREE.Camera()
    disposables.push(rtBack, rtMain, postMat)

    // State
    let activeIdx = 0
    let screenIdx = 0
    let headerTone = ""
    let pSmooth = 0
    let carPos = 0
    let velS = 0
    let mx = 0, my = 0, mxS = 0, myS = 0
    let aspect = 1
    let fit = 1
    let visible = true
    let raf = 0
    let last = performance.now()
    let time = 0
    let first = true

    // Track geometry is cached, so the frame loop reads only window.scrollY and never
    // forces a layout. Re-measured whenever anything on the page changes size.
    let trackTop = 0
    let trackH = 0
    // Scroll position, sampled in the scroll event (before any style writes of the frame).
    let scrollTop = window.scrollY
    const onScroll = () => { scrollTop = window.scrollY }
    window.addEventListener("scroll", onScroll, { passive: true })
    let trackSpan = 0
    let tickH = 0
    let viewH = window.innerHeight || 1
    const measure = () => {
      viewH = window.innerHeight || 1
      const r = root.getBoundingClientRect()
      scrollTop = window.scrollY
      trackTop = r.top + scrollTop
      trackH = r.height
      trackSpan = r.height - stage.clientHeight
      tickH = tickRef.current?.parentElement?.clientHeight ?? 0
    }
    measure()
    const layoutRo = new ResizeObserver(measure)
    layoutRo.observe(root)
    layoutRo.observe(document.body)
    window.addEventListener("portfolio:layout-change", measure)
    window.addEventListener("load", measure)

    // Adaptive resolution: only a device that cannot hold the frame rate steps the canvas
    // resolution down a little (to 80% at most); it steps back up once there is headroom.
    const dprMax = Math.min(window.devicePixelRatio || 1, small ? 1.25 : 1.5)
    const dprFloor = Math.max(Math.min(1, dprMax), dprMax * 0.8)
    let dpr = dprMax
    let perfT = 0
    let perfN = 0
    let calm = 0
    let warm = 0

    readTheme()
    // The words are drawn (and uploaded) once, after the font is ready: drawing first with a
    // fallback face and again later would upload every large word texture twice.
    const drawWordsOnce = () => {
      if (dead || wordsReady) return
      redrawWords()
      wordsReady = true
      warmDone++
    }
    if (document.fonts?.load) {
      document.fonts.load(`800 64px ${fontFamily}`).catch(() => undefined).then(() => document.fonts.ready).then(drawWordsOnce, drawWordsOnce)
    } else drawWordsOnce()

    // Follow host theme switches. `style` is deliberately not observed: the host writes
    // CSS variables to <html> on every scroll tick.
    const mo = new MutationObserver(() => { if (!dead) readTheme() })
    const attrs = { attributes: true, attributeFilter: ["class", "data-theme"] }
    mo.observe(document.documentElement, attrs)
    if (document.body) mo.observe(document.body, attrs)

    const onLost = (e: Event) => {
      e.preventDefault()
      contextLost = true
      lostTimer = window.setTimeout(() => { if (contextLost && !dead) live.current.onFallback?.() }, 4000)
    }
    const onRestored = () => {
      contextLost = false
      window.clearTimeout(lostTimer)
      readTheme()
      redrawWords()
      resize()
    }
    canvas.addEventListener("webglcontextlost", onLost)
    canvas.addEventListener("webglcontextrestored", onRestored)

    const resize = () => {
      const w = stage.clientWidth
      const h = stage.clientHeight
      if (!w || !h) return
      renderer.setPixelRatio(dpr)
      renderer.setSize(w, h, false)
      const bw = Math.floor(w * dpr)
      const bh = Math.floor(h * dpr)
      rtBack.setSize(bw, bh)
      rtMain.setSize(bw, bh)
      prismMat.uniforms.uRes.value.set(bw, bh)
      aspect = w / h
      camera.aspect = aspect
      camera.updateProjectionMatrix()
      backdropMat.uniforms.uAspect.value = aspect
      fit = Math.min(1, Math.max(0.42, aspect / 1.7))
      const tan = Math.tan(THREE.MathUtils.degToRad(19))
      const heroW = 2 * tan * 9.2 * aspect * (aspect < 1 ? 1.25 : 1.02)
      hero.mesh.scale.set(heroW, heroW / hero.aspect, 1)
      const pw = 2 * tan * 8 * aspect * 0.5
      portal.mesh.scale.set(pw, pw / portal.aspect, 1)
      portal.mesh.userData.base = pw
      carousel.scale.setScalar(fit)
      carousel.position.x = aspect > 1.2 ? 0.9 * fit : 0
      carousel.position.y = aspect > 1.2 ? 0.15 : 0.9
      prismGroup.userData.fit = Math.min(1, Math.max(0.5, aspect / 1.3))
    }
    const ro = new ResizeObserver(resize)
    ro.observe(stage)
    resize()

    const io = new IntersectionObserver((entries) => {
      visible = entries[0]?.isIntersecting ?? true
      // The render loop pauses offscreen, so release the header tone here (e.g. after a jump link).
      if (!visible && headerTone) {
        headerTone = ""
        delete document.documentElement.dataset.headerTone
      }
    }, { rootMargin: "200px" })
    io.observe(root)

    const onPointer = (e: PointerEvent) => {
      const r = stage.getBoundingClientRect()
      mx = ((e.clientX - r.left) / r.width) * 2 - 1
      my = ((e.clientY - r.top) / r.height) * 2 - 1
    }
    if (!reduce) stage.addEventListener("pointermove", onPointer, { passive: true })

    // Rotation gizmo
    const gizmoSvg = gizmoSvgRef.current
    const ringPaths = gizmoSvg ? Array.from(gizmoSvg.querySelectorAll<SVGPathElement>("path")) : []
    const axisDots = gizmoSvg ? Array.from(gizmoSvg.querySelectorAll<SVGCircleElement>("circle.axis")) : []
    const gv = new THREE.Vector3()
    let dragging = false
    let lx = 0, ly = 0
    const dq = new THREE.Quaternion()
    const de = new THREE.Euler()
    const announce = () => {
      const deg = Math.round(THREE.MathUtils.radToDeg(userQ.angleTo(identQ)))
      gizmoSvg?.setAttribute("aria-valuenow", String(deg))
      gizmoSvg?.setAttribute("aria-valuetext", `${deg} degrees from rest`)
    }
    const onDown = (e: PointerEvent) => { dragging = true; resetting = false; lx = e.clientX; ly = e.clientY; gizmoSvg?.setPointerCapture(e.pointerId) }
    const onMove = (e: PointerEvent) => {
      if (!dragging) return
      de.set((e.clientY - ly) * 0.018, (e.clientX - lx) * 0.018, 0)
      userQ.premultiply(dq.setFromEuler(de))
      lx = e.clientX
      ly = e.clientY
    }
    const onUp = () => { if (dragging) announce(); dragging = false }
    const onKey = (e: KeyboardEvent) => {
      const k = e.key
      if (k === "Home") { e.preventDefault(); resetting = true; return }
      if (!k.startsWith("Arrow")) return
      e.preventDefault()
      resetting = false
      de.set(k === "ArrowUp" ? -0.15 : k === "ArrowDown" ? 0.15 : 0, k === "ArrowLeft" ? -0.15 : k === "ArrowRight" ? 0.15 : 0, 0)
      userQ.premultiply(dq.setFromEuler(de))
      announce()
    }
    gizmoSvg?.addEventListener("pointerdown", onDown)
    gizmoSvg?.addEventListener("pointermove", onMove)
    gizmoSvg?.addEventListener("pointerup", onUp)
    gizmoSvg?.addEventListener("pointercancel", onUp)
    gizmoSvg?.addEventListener("keydown", onKey)

    const drawGizmo = (q: THREE.Quaternion) => {
      for (let r = 0; r < ringPaths.length; r++) {
        let d = ""
        for (let i = 0; i <= 32; i++) {
          const a = (i / 32) * Math.PI * 2
          const c = Math.cos(a), s = Math.sin(a)
          if (r === 0) gv.set(c, s, 0)
          else if (r === 1) gv.set(0, c, s)
          else gv.set(c, 0, s)
          gv.applyQuaternion(q)
          d += `${i ? "L" : "M"}${(31 + gv.x * 26).toFixed(1)} ${(31 - gv.y * 26).toFixed(1)}`
        }
        ringPaths[r].setAttribute("d", d)
      }
      for (let i = 0; i < axisDots.length; i++) {
        gv.set(i === 0 ? 1 : 0, i === 1 ? 1 : 0, i === 2 ? 1 : 0).applyQuaternion(q)
        axisDots[i].setAttribute("cx", (31 + gv.x * 26).toFixed(1))
        axisDots[i].setAttribute("cy", (31 - gv.y * 26).toFixed(1))
      }
    }

    const lines = copyRef.current ? Array.from(copyRef.current.querySelectorAll<HTMLElement>(".psx-line")) : []
    const lineTexts = lines.map((line) => line.querySelector<HTMLElement>(".psx-line__text") ?? line)
    const lineTracks = lines.map((line) => line.querySelector<HTMLElement>(".psx-line__track"))
    const lineEdges = lines.map((line) => line.querySelector<HTMLElement>(".psx-line__edge"))
    // The prism's light is written straight onto its parts (no inherited custom property), so
    // a change touches only their own compositor layers and never repaints the sheet.
    const prismHalo = sheet.querySelector<HTMLElement>(".psx-prism__halo")
    const prismInner = sheet.querySelector<HTMLElement>(".psx-prism__inner")
    const prismRays = Array.from(sheet.querySelectorAll<HTMLElement>(".psx-prism__spectrum i"))

    // The first paint of the statement costs one long GPU frame (raster programs and display-size
    // glyphs are built on first use). Pay it once, at an idle moment after the entrance while the
    // chapter is still below the fold: the sheet is shown fully written but transparent for
    // a few frames, then every style it had is put back and rewritten by the next frame.
    let sheetWarmTimer = 0
    let sheetWarmIdle = 0
    const warmSheet = () => {
      if (dead || stage.getBoundingClientRect().top < window.innerHeight) return
      const els = [sheet, ...lineTexts, ...lineEdges, prismInner, ...prismRays].filter((el): el is HTMLElement => !!el)
      const saved = els.map((el) => el.style.cssText)
      sheet.style.visibility = "visible"
      sheet.style.opacity = "0.01"
      sheet.style.transform = "translate3d(0,0,0)"
      for (const el of lineTexts) el.style.clipPath = "inset(-.4em -.4em -.4em -.4em)"
      for (const el of lineEdges) if (el) el.style.opacity = "1"
      if (prismInner) prismInner.style.opacity = "1"
      for (const el of prismRays) el.style.transform = "scaleX(1)"
      let frames = 0
      const restore = () => {
        if (!dead && ++frames < 4) { requestAnimationFrame(restore); return }
        els.forEach((el, i) => { el.style.cssText = saved[i]; written.delete(el) })
      }
      requestAnimationFrame(restore)
    }
    const scheduleSheetWarm = () => {
      window.clearTimeout(sheetWarmTimer)
      sheetWarmTimer = window.setTimeout(() => {
        if (typeof window.requestIdleCallback === "function") sheetWarmIdle = window.requestIdleCallback(warmSheet, { timeout: 2000 })
        else warmSheet()
      }, 3500)
    }
    if (document.body.dataset.experienceReady === "true") scheduleSheetWarm()
    else window.addEventListener("portfolio:loader-complete", scheduleSheetWarm, { once: true })
    const camPos = new THREE.Vector3()
    const camLook = new THREE.Vector3()
    const showPos = new THREE.Vector3()
    const showLook = new THREE.Vector3()
    const targetBg = new THREE.Color()
    const targetGlow = new THREE.Color()
    const targetAccent = new THREE.Color()
    const written = new WeakMap<HTMLElement, Map<string, string>>()
    const put = (el: HTMLElement, prop: string, value: string) => {
      let m = written.get(el)
      if (!m) { m = new Map(); written.set(el, m) }
      if (m.get(prop) === value) return
      m.set(prop, value)
      el.style.setProperty(prop, value)
    }
    const setOpacity = (el: HTMLElement | null, v: number) => { if (el) put(el, "opacity", v < 0.004 ? "0" : v.toFixed(3)) }
    const setShown = (el: HTMLElement | null, v: number, threshold = 0.05) => {
      if (!el) return
      setOpacity(el, v)
      put(el, "visibility", v > threshold ? "visible" : "hidden")
    }
    const headerProbe = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--header-height")) * 16 || 72
    let headerH = headerProbe()
    const onWinResize = () => { headerH = headerProbe(); measure() }
    window.addEventListener("resize", onWinResize)

    // Compile every shader up front, in parallel where the browser supports it
    // (KHR_parallel_shader_compile), so neither start-up nor any beat stalls on a compile.
    // The chapter does not draw until the programs are ready; it is still off screen then.
    let compiled = false
    {
      const groups = [heroGroup, prismGroup, prism, carousel, portalGroup, showcase]
      const was = groups.map((g) => g.visible)
      for (const g of groups) g.visible = true
      try {
        renderer.setRenderTarget(rtMain)
        const main = renderer.compileAsync(scene, camera)
        renderer.setRenderTarget(null)
        const post = renderer.compileAsync(postScene, postCam)
        const done = () => { compiled = true; warmDone++ }
        Promise.all([main, post]).then(done, done)
      } catch {
        // Precompiling is only an optimisation; shaders still compile on first use.
        compiled = true
        warmDone++
      }
      groups.forEach((g, i) => { g.visible = was[i] })
    }

    // One full render with every group switched on, done while the chapter is still behind the
    // loader: render targets are allocated, the remaining small textures (card placeholders)
    // are uploaded and every program is bound once, so the first visible frame of each beat
    // costs no more than any other frame.
    const warmUp = () => {
      const groups = [heroGroup, prismGroup, prism, carousel, portalGroup, showcase]
      const was = groups.map((g) => g.visible)
      for (const g of groups) g.visible = true
      try {
        // The back pass never contains the prism: it samples this target.
        prism.visible = false
        renderer.setRenderTarget(rtBack)
        renderer.render(scene, camera)
        prism.visible = true
        prismMat.uniforms.tBack.value = rtBack.texture
        renderer.setRenderTarget(rtMain)
        renderer.render(scene, camera)
        renderer.setRenderTarget(null)
        renderer.render(postScene, postCam)
      } catch {
        // Only a warm-up: the real frames render the same scene.
      }
      groups.forEach((g, i) => { g.visible = was[i] })
    }

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame)
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      if (uploads.length && !contextLost && !document.hidden && !entrance) {
        const next = uploads.shift()!
        renderer.initTexture(next.tex)
        next.then?.()
        warmDone++
      }
      if (!warmed && !contextLost) {
        const ready = compiled && wordsReady && !uploads.length && (pendingImages <= 0 || now - mountedAt > 6000)
        if (ready) {
          warmed = true
          warmUp()
          live.current.onWarmProgress?.(1)
          live.current.onWarm?.()
        } else {
          const value = Math.min(0.99, warmDone / Math.max(1, warmTotal))
          if (Math.abs(value - warmSent) > 0.004) {
            warmSent = value
            live.current.onWarmProgress?.(value)
          }
        }
      }
      if (!visible || contextLost || document.hidden || !compiled) return
      time += dt
      const L = live.current
      const T = L.timeline
      if (L.accent !== accentCss) readTheme()
      if (L.heroWord !== drawnHero || L.portalWord !== drawnPortal) redrawWords()
      const fx = clamp01(L.distortion) * (reduce ? 0.12 : 1)

      // Exponential smoothing, identical at 30, 60 or 120 Hz.
      const ease = (k: number) => 1 - Math.exp(-k * dt)

      const top = trackTop - scrollTop
      const pT = trackSpan > 0 ? clamp01(-top / trackSpan) : 0
      pSmooth = reduce || first ? pT : pSmooth + (pT - pSmooth) * ease(7)
      if (Math.abs(pT - pSmooth) < 0.00002) pSmooth = pT
      const p = pSmooth

      mxS += (mx - mxS) * ease(5)
      myS += (my - myS) * ease(5)
      world.rotation.y = mxS * 0.05
      world.rotation.x = myS * 0.035

      // Hero
      const heroT = seg(p, ...T.heroT)
      const heroOut = smooth(seg(p, ...T.heroOut))
      hero.mat.uniforms.uOpacity.value = 1 - heroOut
      hero.mesh.position.z = -1.2 - heroOut * 3.5
      heroGroup.visible = heroOut < 0.999
      const pf = prismGroup.userData.fit as number
      prismGroup.position.set(lerp(0, -0.8, heroOut), lerp(OPENER.y, 0.35, heroOut), lerp(OPENER.z, -2.6, heroOut))
      prismGroup.scale.setScalar(lerp(1, 0.78, heroOut) * pf)
      // Hidden while the chapter scrolls in (the hero's A is on its way), then faded in at rest
      // over the same distance the hero's A fades out.
      const prismAlpha = clamp01((scrollTop - trackTop) / (viewH * GLASS_HANDOFF_VH))
      prismMat.uniforms.uAlpha.value = prismAlpha
      prismMat.uniforms.uLight.value.set(mxS, myS)
      const prismOn = p < T.prismEnd && prismAlpha > 0.001
      if (resetting) {
        userQ.slerp(identQ, ease(7.7))
        if (userQ.angleTo(identQ) < 0.002) { userQ.identity(); resetting = false; announce() }
      }
      // Spin only once the hand-over is done; scrolling back, ease to face the viewer again so
      // the hero's A finds this one in the same pose.
      if (p > 0.012) {
        if (!reduce) spinAngle += dt * clamp01(L.spinSpeed) * 0.95 * clamp01((p - 0.012) / 0.02)
      } else {
        const facing = Math.round(spinAngle / (Math.PI * 2)) * Math.PI * 2
        spinAngle += (facing - spinAngle) * ease(6)
      }
      spinQ.setFromAxisAngle(Y, spinAngle)
      prism.quaternion.copy(userQ).multiply(spinQ)
      if (prismOn) drawGizmo(prism.quaternion)

      // Carousel
      const carIn = outCubic(seg(p, ...T.carIn))
      const carOut = seg(p, ...T.carOut)
      const carAlpha = carIn * (1 - carOut)
      // Soft snap: each card holds while centred, then glides to the next in step with the
      // scroll, so the carousel moves continuously instead of jumping once per project.
      const cRaw = seg(p, ...T.carousel) * (N - 1)
      const cBase = Math.max(0, Math.min(N - 2, Math.floor(cRaw)))
      const cTarget = N > 1 ? cBase + smooth(seg(cRaw - cBase, 0.28, 0.72)) : 0
      const idx = Math.min(N - 1, Math.max(0, Math.round(cTarget)))
      const prev = carPos
      carPos = reduce || first ? cTarget : carPos + (cTarget - carPos) * ease(9)
      if (Math.abs(cTarget - carPos) < 0.0005) carPos = cTarget
      velS += ((carPos - prev) / Math.max(dt, 0.001) - velS) * ease(17)
      const vel = first ? 0 : THREE.MathUtils.clamp(velS * 0.35, -1, 1)
      carousel.visible = carAlpha > 0.002
      carousel.position.z = -carOut * 2.5
      for (let i = 0; i < cards.length; i++) {
        const u = cards[i].mat.uniforms
        const d = i - carPos
        u.uTheta.value = d * STEP + (1 - carIn) * 1.5
        u.uVel.value = reduce ? 0 : vel
        u.uDim.value = 0.42 + 0.58 * clamp01(1 - Math.abs(d))
        u.uAlpha.value = carAlpha * clamp01(2.4 - Math.abs(d))
      }
      ghost.mat.uniforms.uOpacity.value = 0.13 * carAlpha
      if (idx !== activeIdx) {
        activeIdx = idx
        setActive(idx)
        showGhost(idx)
      }
      setShown(metaRef.current, carAlpha)
      setShown(navRef.current, carAlpha * 0.95)
      setShown(gizmoRef.current, 1 - seg(p, ...T.gizmoOut))

      // Inverted wipe
      const wipe = 1 - Math.pow(1 - seg(p, ...T.wipe), 2)
      const hole = smooth(seg(p, ...T.hole))
      const sheetOn = wipe > 0 && hole < 1
      put(sheet, "visibility", sheetOn ? "visible" : "hidden")
      if (sheetOn) {
        put(sheet, "transform", `translate3d(0,${((1 - wipe) * 100).toFixed(2)}%,0)`)
        const rad = ((1 - wipe) * 50).toFixed(1)
        const rv = ((1 - wipe) * 22).toFixed(1)
        put(sheet, "border-radius", `${rad}% ${rad}% 0 0 / ${rv}vh ${rv}vh 0 0`)
        if (hole > 0) {
          const l = (50 - hole * 50).toFixed(2)
          const r = (50 + hole * 50).toFixed(2)
          put(sheet, "clip-path", `polygon(evenodd,0 0,100% 0,100% 100%,0 100%,0 0,${l}% 0,${r}% 0,${r}% 100%,${l}% 100%,${l}% 0)`)
        } else put(sheet, "clip-path", "none")
        for (let i = 0; i < lines.length; i++) {
          const t = outCubic(seg(p, ...T.line(i)))
          // The depth glow bleeds past the glyph box: open the clip a little above, below and
          // behind the text once writing starts, and past the end once the line is complete.
          put(lineTexts[i], "clip-path", t <= 0 ? "inset(0 100% 0 0)" : t >= 1 ? "inset(-.4em -.4em -.4em -.4em)" : `inset(-.4em ${((1 - t) * 100).toFixed(1)}% -.4em -.4em)`)
          // A spectral light rides the reveal edge, as if the beam writes the line.
          const track = lineTracks[i]
          if (track) put(track, "transform", `translate3d(${(t * 100).toFixed(2)}%,0,0)`)
          setOpacity(lineEdges[i], Math.sin(Math.PI * t))
        }
        // The light reaches the prism as the lines are written.
        const light = lines.length ? smooth(seg(p, T.line(0)[0], T.line(lines.length - 1)[1])) : 1
        setOpacity(prismHalo, 0.35 + 0.5 * light)
        setOpacity(prismInner, light)
        // Never a zero scale: a singular transform drops the layer, and re-adding it re-layerizes the page.
        const reach = Math.max(0.002, light).toFixed(3)
        for (let k = 0; k < prismRays.length; k++) {
          put(prismRays[k], "transform", `rotate(${(-4 + k * 2.6).toFixed(1)}deg) scaleX(${reach})`)
        }
        setOpacity(noteRef.current, seg(p, ...T.note))
        setOpacity(copyRef.current, 1 - seg(p, ...T.copyOut))
      }

      // The fixed site header sits over the stage: paper text on ink, ink text on the sheet.
      const probeY = headerH * 0.5
      const onStage = top <= probeY && top + trackH > probeY
      // (The statement sheet is dark too, so the header stays light over the whole stage.)
      const nextHeader = onStage ? "invert" : ""
      if (nextHeader !== headerTone) {
        headerTone = nextHeader
        if (headerTone) document.documentElement.dataset.headerTone = headerTone
        else delete document.documentElement.dataset.headerTone
      }

      // Portal
      const z = seg(p, ...T.portal)
      const ez = inOutExpo(z)
      const portalOn = p > T.portalOn && z < 1
      portalGroup.visible = portalOn
      if (portalOn) {
        const base = (portal.mesh.userData.base as number) || 4
        const sc = base * (1 + ez * 30)
        portal.mesh.scale.set(sc, sc / portal.aspect, 1)
        portal.mesh.position.x = -ez * sc * 0.07
        portal.mat.uniforms.uOpacity.value = 1 - seg(z, 0.72, 1)
        portal.mesh.rotation.z = ez * 0.12
      }
      const burst = Math.sin(Math.PI * clamp01(z))
      postMat.uniforms.uCA.value = (0.006 + Math.abs(vel) * 0.05 + Math.pow(burst, 1.3) * 0.34) * fx
      postMat.uniforms.uFish.value = burst * 1.1 * fx
      postMat.uniforms.uGrain.value = reduce ? 0 : clamp01(L.grain) * 0.08
      postMat.uniforms.uTime.value = time

      // Showcase
      const showIn = smooth(seg(p, ...T.showIn))
      const sRaw = seg(p, ...T.showcase) * (S - 1)
      const sBase = Math.min(S - 1, Math.floor(sRaw))
      const sK = S > 1 ? sBase + smooth(seg(sRaw - sBase, 0.2, 0.8)) : 0
      const sA = Math.min(S - 1, Math.floor(sK))
      const sB = Math.min(S - 1, sA + 1)
      const sF = sK - sA
      showcase.visible = showIn > 0.002 && screens.length > 0
      if (showcase.visible) {
        wall.mat.uniforms.uOpacity.value = 0.2 * showIn
        for (let i = 0; i < screens.length; i++) {
          const u = screens[i].mat.uniforms
          u.uAlpha.value = showIn
          u.uDim.value = 1
        }
        const narrow = aspect < 1.1
        const wide = clamp01((aspect - 1.1) / 0.7)
        const off = narrow ? 0 : lerp(1.15, 1.5, wide)
        const dist = narrow ? 11.5 : lerp(11.2, 7.4, wide)
        const drop = narrow ? -1.5 : 0
        showLook.lerpVectors(screenPos[sA], screenPos[sB], sF)
        showPos.copy(showLook)
        showLook.x += off
        showLook.y += drop
        showPos.x += off * 0.55 + (sK - (S - 1) / 2) * 0.9 + Math.sin(sF * Math.PI) * 1.2
        showPos.y += 0.2 + drop
        showPos.z += dist + Math.sin(sF * Math.PI) * 1.4 + (1 - showIn) * 4
        const nextScreen = Math.min(S - 1, Math.round(sK))
        if (nextScreen !== screenIdx) { screenIdx = nextScreen; setScreen(nextScreen) }
      }
      setShown(svcRef.current, screens.length ? seg(p, ...T.svcText) * (1 - Math.sin(sF * Math.PI) * 0.9) : 0, 0.3)

      // Camera
      camPos.set(0, 0, 8 - heroT * 0.9)
      camLook.set(0, 0, 0)
      if (showIn > 0 && screens.length) {
        camPos.lerp(showPos, showIn)
        camLook.lerp(showLook, showIn)
      }
      camera.position.copy(camPos)
      camera.lookAt(camLook)

      // Backdrop
      const bu = backdropMat.uniforms
      let lit = 1
      let grid = 1
      if (p < T.carouselTint) {
        targetBg.copy(BG)
        targetGlow.copy(ACCENT).lerp(projectColors[activeIdx] ?? ACCENT, carAlpha)
        targetAccent.copy(ACCENT).lerp(projectColors[activeIdx] ?? ACCENT, carAlpha * 0.6)
      } else if (showIn < 0.5) {
        targetBg.copy(BG)
        targetGlow.copy(BG)
        targetAccent.copy(ACCENT)
        lit = 0.25
      } else {
        targetAccent.copy(svcColors[sA] ?? ACCENT).lerp(svcColors[sB] ?? ACCENT, sF)
        targetBg.copy(BG).lerp(targetAccent, 0.22)
        targetGlow.copy(targetAccent)
        lit = 0.7
        grid = 1.6
      }
      const cl = reduce || first ? 1 : ease(5)
      ;(bu.uBg.value as THREE.Color).lerp(targetBg, cl)
      ;(bu.uGlow.value as THREE.Color).lerp(targetGlow, cl)
      ;(bu.uAccent.value as THREE.Color).lerp(targetAccent, cl)
      bu.uLit.value = lerp(bu.uLit.value as number, lit, cl)
      bu.uGrid.value = lerp(bu.uGrid.value as number, grid, cl)
      bu.uTime.value = reduce ? 0 : time
      ;(bu.uOffset.value as THREE.Vector2).set(p * 14 + mxS * 0.25 + camPos.x * 0.35, -myS * 0.25 + p * 3)
      wallColor.copy(bu.uAccent.value as THREE.Color).lerp(INK, 0.35)

      // Progress tick
      if (tickRef.current) put(tickRef.current, "transform", `translate3d(0,${(p * tickH).toFixed(1)}px,0)`)

      // Render
      prism.visible = false
      if (prismOn) {
        const cv = carousel.visible
        carousel.visible = false
        renderer.setRenderTarget(rtBack)
        renderer.render(scene, camera)
        carousel.visible = cv
        prismMat.uniforms.tBack.value = rtBack.texture
        prism.visible = true
      }
      renderer.setRenderTarget(rtMain)
      renderer.render(scene, camera)
      renderer.setRenderTarget(null)
      renderer.render(postScene, postCam)
      if (first) {
        first = false
        root.dataset.ready = "true"
        L.onReady?.()
      }

      // Skip the first second (texture uploads, warm-up) before judging the frame rate.
      if (warm < 1) { warm += dt; return }
      perfT += dt
      perfN++
      if (perfT >= 1.5) {
        const avg = perfT / perfN
        perfT = 0
        perfN = 0
        if (avg > 1 / 48 && dpr > dprFloor + 0.001) {
          dpr = Math.max(dprFloor, dpr - 0.1)
          calm = 0
          resize()
        } else if (avg < 1 / 57 && dpr < dprMax - 0.001) {
          if (++calm >= 3) {
            dpr = Math.min(dprMax, dpr + 0.1)
            calm = 0
            resize()
          }
        } else calm = 0
      }
    }
    raf = requestAnimationFrame(frame)

    return () => {
      dead = true
      cancelAnimationFrame(raf)
      window.clearTimeout(lostTimer)
      ro.disconnect()
      layoutRo.disconnect()
      window.removeEventListener("portfolio:layout-change", measure)
      window.removeEventListener("load", measure)
      window.removeEventListener("portfolio:hero-intro-phase", onIntroPhase)
      window.removeEventListener("portfolio:loader-complete", onEntranceDone)
      window.removeEventListener("portfolio:loader-complete", scheduleSheetWarm)
      window.clearTimeout(sheetWarmTimer)
      if (sheetWarmIdle && typeof window.cancelIdleCallback === "function") window.cancelIdleCallback(sheetWarmIdle)
      window.removeEventListener("scroll", onScroll)
      io.disconnect()
      mo.disconnect()
      window.removeEventListener("resize", onWinResize)
      canvas.removeEventListener("webglcontextlost", onLost)
      canvas.removeEventListener("webglcontextrestored", onRestored)
      stage.removeEventListener("pointermove", onPointer)
      gizmoSvg?.removeEventListener("pointerdown", onDown)
      gizmoSvg?.removeEventListener("pointermove", onMove)
      gizmoSvg?.removeEventListener("pointerup", onUp)
      gizmoSvg?.removeEventListener("pointercancel", onUp)
      gizmoSvg?.removeEventListener("keydown", onKey)
      delete document.documentElement.dataset.headerTone
      delete root.dataset.ready
      probe.remove()
      for (const t of textures) t.dispose()
      for (const d of disposables) d.dispose()
      renderer.dispose()
    }
  }, [projects, featured, fontFamily])

  const style = {
    "--psx-accent": accent,
    "--psx-font": fontFamily,
  } as React.CSSProperties

  const total = projects.length

  return (
    <section ref={rootRef} className={className ? `psx ${className}` : "psx"} style={style} aria-label={labels.carousel}>
      <style>{CSS}</style>
      <div ref={stageRef} className="psx-stage" data-tone="normal">
        <a className="psx-skip psx-label" href={skipHref} data-focus-target>{labels.skip}</a>
        <canvas ref={canvasRef} className="psx-canvas" aria-hidden="true" />

        <div ref={sheetRef} className="psx-sheet" aria-hidden={statement.length ? undefined : true}>
          <div className="psx-sheet__room" aria-hidden="true" />
          {statementImage ? (
            <div className="psx-prism" aria-hidden="true">
              <span className="psx-prism__halo" />
              <span className="psx-prism__floor" />
              <span className="psx-prism__beam" />
              <span className="psx-prism__inner" />
              <span className="psx-prism__spectrum">
                {SPECTRUM.map((color, k) => (
                  <i key={color} style={{ "--ray": color, "--i": k } as React.CSSProperties} />
                ))}
              </span>
              <span className="psx-prism__glass">
                {/* eslint-disable-next-line @next/next/no-img-element -- a decorative still inside the WebGL chapter */}
                <img src={statementImage} alt="" loading="lazy" decoding="async" draggable={false} />
              </span>
            </div>
          ) : null}
          <div ref={copyRef} className="psx-copy">
            <span className="psx-kicker psx-label">{labels.statement}</span>
            {statement.map((line, i) => (
              <span key={`${i}-${line}`} className="psx-line">
                <span className="psx-line__text" data-text={line}>{line}</span>
                <span className="psx-line__track" aria-hidden="true"><span className="psx-line__edge" /></span>
              </span>
            ))}
            {statementNote ? <p ref={noteRef} className="psx-note">{statementNote}</p> : null}
          </div>
        </div>

        <div className="psx-ticks" aria-hidden="true">
          {Array.from({ length: 17 }, (_, i) => (
            <i key={i} className={i % 4 === 0 ? "big" : undefined} style={{ top: `${(i / 16) * 100}%` }} />
          ))}
          <b ref={tickRef} />
        </div>

        <div ref={gizmoRef} className="psx-gizmo">
          <svg
            ref={gizmoSvgRef}
            viewBox="0 0 62 62"
            role="slider"
            tabIndex={0}
            aria-label="Prism rotation. Drag, or use the arrow keys. Home resets."
            aria-valuemin={0}
            aria-valuemax={180}
            aria-valuenow={0}
            aria-valuetext="0 degrees from rest"
          >
            <circle cx="31" cy="31" r="29" fill="currentColor" fillOpacity="0.05" stroke="currentColor" strokeOpacity="0.35" strokeWidth="1" />
            <path strokeOpacity="0.95" />
            <path strokeOpacity="0.6" />
            <path strokeOpacity="0.35" />
            <circle className="axis" r="2.4" fill="currentColor" />
            <circle className="axis" r="2.4" fill="currentColor" fillOpacity="0.7" />
            <circle className="axis" r="2.4" fill="currentColor" fillOpacity="0.45" />
          </svg>
        </div>

        <div role="group" aria-roledescription="carousel" aria-label={labels.carousel} onKeyDown={onCarouselKey}>
          <div className="psx-sr" aria-live="polite" aria-atomic="true">
            {project ? `Project ${active + 1} of ${total}: ${project.title}` : ""}
          </div>
          <div ref={metaRef} className="psx-meta" role="group" aria-roledescription="slide" aria-label={`${active + 1} of ${total}`}>
            <div className="psx-count psx-label">
              <span>{pad2(active + 1)} / {pad2(total)}</span>
              {project?.category ? <em>{project.category}</em> : null}
            </div>
            <h3 ref={titleRef} className="psx-title">{project?.title}</h3>
            {project?.description ? <p className="psx-desc">{project.description}</p> : null}
            <ul className="psx-tags" key={active}>
              {(project?.tags ?? []).map((t, i) => (
                <li key={t} style={{ animationDelay: `${i * 40}ms` }}>{t}</li>
              ))}
            </ul>
            <div className="psx-actions psx-label">
              {project?.liveUrl ? (
                <a className="is-primary" href={project.liveUrl} target="_blank" rel="noopener noreferrer">
                  {labels.live} <span aria-hidden="true">↗</span>
                </a>
              ) : null}
              {project?.repoUrl ? (
                <a href={project.repoUrl} target="_blank" rel="noopener noreferrer">
                  {labels.repo} <span aria-hidden="true">↗</span>
                </a>
              ) : null}
              {onOpenCaseStudy && project ? (
                <button type="button" onClick={() => onOpenCaseStudy(project.id)}>
                  {labels.caseStudy} <span aria-hidden="true">↓</span>
                </button>
              ) : null}
              {contactHref ? (
                <a href={contactHref} target="_blank" rel="noopener noreferrer">
                  {labels.contact} <span aria-hidden="true">↗</span>
                </a>
              ) : null}
            </div>
          </div>
          <div ref={navRef} className="psx-nav psx-label">
            <button type="button" onClick={() => goTo(active - 1)} disabled={active === 0} aria-label={labels.prev}>
              <span aria-hidden="true">←</span>
            </button>
            <button type="button" onClick={() => goTo(active + 1)} disabled={active >= total - 1} aria-label={labels.next}>
              <span aria-hidden="true">→</span>
            </button>
            <a href={skipHref} data-focus-target>{labels.allWork} <span aria-hidden="true">↓</span></a>
          </div>
        </div>

        {feature ? (
          <div ref={svcRef} className="psx-svc" key={screen}>
            <span className="psx-badge psx-label">{labels.featured} {pad2(screen + 1)} / {pad2(featured.length)}</span>
            <h3>{feature.title}</h3>
            {feature.category ? <p className="psx-cat psx-label">{feature.category}</p> : <span />}
            <p className="psx-body">{feature.body}</p>
            {feature.liveUrl ? (
              <div className="psx-actions psx-label">
                <a className="is-primary" href={feature.liveUrl} target="_blank" rel="noopener noreferrer">
                  {labels.visit} <span aria-hidden="true">↗</span>
                </a>
              </div>
            ) : <span />}
          </div>
        ) : null}

      </div>
    </section>
  )
}

export default PrismHeroScrollShowcase
