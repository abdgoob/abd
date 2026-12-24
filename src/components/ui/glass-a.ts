import * as THREE from "three"

/**
 * The glass letter A shared by the hero and the work chapter's opener.
 *
 * The outline is the first A of the hero headline, traced from the site's heavy Helvetica
 * (weight 800) in a 297 x 273 box (273 = cap height). Its edges are all straight, so the
 * polygon reproduces the glyph exactly: flat apex, crossbar and triangular counter.
 */
const OUTER: ReadonlyArray<readonly [number, number]> = [
  [102, 0], [195, 0], [297, 273], [210, 273], [199, 225], [98, 225], [87, 273], [0, 273],
]
const COUNTER: ReadonlyArray<readonly [number, number]> = [[148.5, 70], [180, 170], [117, 170]]

/** Width / cap height of the glyph. */
export const GLASS_A_ASPECT = 297 / 273

/** Geometry is centred on the origin with a cap height of 2 world units. */
const toUnits = ([x, y]: readonly [number, number]) => new THREE.Vector2((x - 148.5) / 136.5, (136.5 - y) / 136.5)

/**
 * Extruded glass A with a flat chamfer all round (the cut facets of a prism). Besides normals,
 * every triangle carries barycentric coordinates and a mask of which of its edges are real
 * creases (not triangulation diagonals), so the shader can light the facet edges.
 */
export function buildGlassAGeometry({ depth = 0.3, chamfer = 0.13, thickness = 0.17 } = {}) {
  const shape = new THREE.Shape(OUTER.map(toUnits))
  shape.holes.push(new THREE.Path(COUNTER.map(toUnits)))
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: thickness,
    bevelSize: chamfer,
    // Keep the outline on the glyph: the chamfer cuts inwards instead of fattening the letter.
    bevelOffset: -chamfer,
    bevelSegments: 1,
    curveSegments: 1,
  })
  geo.translate(0, 0, -depth / 2)
  // ExtrudeGeometry is non-indexed, so normals stay per face: crisp, faceted glass.
  geo.computeVertexNormals()
  addEdgeAttributes(geo)
  geo.computeBoundingBox()
  return geo
}

function addEdgeAttributes(geo: THREE.BufferGeometry) {
  const pos = geo.getAttribute("position") as THREE.BufferAttribute
  const tris = pos.count / 3
  const key = (i: number) => `${pos.getX(i).toFixed(4)},${pos.getY(i).toFixed(4)},${pos.getZ(i).toFixed(4)}`
  const edgeKey = (a: number, b: number) => {
    const ka = key(a)
    const kb = key(b)
    return ka < kb ? ka + "|" + kb : kb + "|" + ka
  }
  const normals: THREE.Vector3[] = []
  const a = new THREE.Vector3()
  const b = new THREE.Vector3()
  const c = new THREE.Vector3()
  const owners = new Map<string, number[]>()
  for (let t = 0; t < tris; t++) {
    a.fromBufferAttribute(pos, t * 3)
    b.fromBufferAttribute(pos, t * 3 + 1)
    c.fromBufferAttribute(pos, t * 3 + 2)
    normals.push(new THREE.Vector3().subVectors(c, b).cross(new THREE.Vector3().subVectors(a, b)).normalize())
    for (let e = 0; e < 3; e++) {
      const k = edgeKey(t * 3 + ((e + 1) % 3), t * 3 + ((e + 2) % 3))
      const list = owners.get(k)
      if (list) list.push(t)
      else owners.set(k, [t])
    }
  }
  const bary = new Float32Array(pos.count * 3)
  const edge = new Float32Array(pos.count * 3)
  for (let t = 0; t < tris; t++) {
    const flags = [0, 0, 0]
    for (let e = 0; e < 3; e++) {
      // Edge e is the one opposite vertex e. It is a crease unless a coplanar triangle shares it.
      const k = edgeKey(t * 3 + ((e + 1) % 3), t * 3 + ((e + 2) % 3))
      const others = (owners.get(k) ?? []).filter((o) => o !== t)
      flags[e] = others.some((o) => Math.abs(normals[o].dot(normals[t])) > 0.999) ? 0 : 1
    }
    for (let v = 0; v < 3; v++) {
      const i = (t * 3 + v) * 3
      bary[i + v] = 1
      edge[i] = flags[0]
      edge[i + 1] = flags[1]
      edge[i + 2] = flags[2]
    }
  }
  geo.setAttribute("bary", new THREE.BufferAttribute(bary, 3))
  geo.setAttribute("edge", new THREE.BufferAttribute(edge, 3))
}

/** The opener pose in the work chapter's world (camera fov 38 at z 8): where the hero's A lands. */
export const OPENER = { y: -0.1, z: 1.2, scale: 1.3 } as const
export const openerFit = (aspect: number) => Math.min(1, Math.max(0.5, aspect / 1.3))
export const CAMERA = { fov: 38, z: 8 } as const

export const GLASS_COLORS = {
  violet: "#a020ff",
  deep: "#6200cc",
  highlight: "#e4c5ff",
  paper: "#f5f1f3",
  night: "#140b22",
  /** The hero's A over the darkened page: lighter than the chapter's night, because the
   *  chapter's A also refracts the bright WORK letters behind it. */
  dusk: "#5a4a70",
} as const

export const GLASS_VERT = /* glsl */ `
attribute vec3 bary;
attribute vec3 edge;
varying vec3 vN;
varying vec3 vW;
varying vec3 vL;
varying vec3 vBary;
varying vec3 vEdge;
void main(){
  vL = position;
  vBary = bary;
  vEdge = edge;
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz;
  vN = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * w;
}`

/**
 * A soft photo studio around the letter. Behind it (what refraction sees): the backdrop (paper
 * in the hero, night in the chapter) with violet light pooled low and to the left. Around it
 * (what the faces reflect): a large violet softbox to the left, a deep violet card to the
 * right, white strip lights above and a lilac rim from below. uLight moves the lights.
 */
const STUDIO = /* glsl */ `
uniform vec3 uViolet;
uniform vec3 uDeep;
uniform vec3 uHi;
uniform vec3 uAmb;
uniform vec2 uLight;
vec3 studio(vec3 d){
  d = normalize(d);
  vec3 c = uAmb * mix(0.92, 1.04, smoothstep(-0.8, 0.8, d.y));
  c = mix(c, uViolet, smoothstep(-0.15, -0.9, d.y + d.x * 0.35) * 0.6);
  vec3 kv = normalize(vec3(-0.85 + uLight.x * 0.5, 0.2 - uLight.y * 0.35, 0.45));
  c = mix(c, uViolet * 1.1, smoothstep(0.45, 0.9, dot(d, kv)) * 0.9);
  vec3 kd = normalize(vec3(0.9, 0.1 - uLight.y * 0.2, -0.1));
  c = mix(c, uDeep, smoothstep(0.55, 0.92, dot(d, kd)) * 0.75);
  vec3 kw = normalize(vec3(0.35 + uLight.x * 0.45, 0.9 - uLight.y * 0.25, 0.25));
  c += vec3(smoothstep(0.86, 0.975, dot(d, kw)) * 1.3);
  vec3 kw2 = normalize(vec3(-0.45 + uLight.x * 0.3, 0.75, 0.5));
  c += vec3(smoothstep(0.93, 0.99, dot(d, kw2)) * 0.9);
  vec3 kr = normalize(vec3(0.6, -0.7, 0.4));
  c = mix(c, uHi, smoothstep(0.72, 0.96, dot(d, kr)) * 0.7);
  return c;
}
varying vec3 vBary;
varying vec3 vEdge;
// 1 on a facet crease, fading to 0 over ~1.5px.
float crease(){
  vec3 d = mix(vec3(1.0), vBary, vEdge);
  float e = min(min(d.x, d.y), d.z);
  return 1.0 - smoothstep(0.0, fwidth(e) * 1.6, e);
}
vec3 refr(vec3 i, vec3 n, float eta){
  vec3 r = refract(i, n, eta);
  return dot(r, r) < 1e-4 ? reflect(i, n) : r;
}`

/**
 * Hero glass on a transparent canvas (premultiplied alpha). Faces turned to the viewer stay
 * clear and only tint the page behind them; facets turned away grow denser and carry the
 * violet. Refraction uses a slightly different index per channel (dispersion), one internal
 * bounce adds depth, and reflections are added as light on top.
 */
export const GLASS_FRAG_HERO = /* glsl */ `
precision highp float;
varying vec3 vN;
varying vec3 vW;
varying vec3 vL;
uniform float uOpacity;
uniform float uBack;
${STUDIO}
void main(){
  vec3 n = normalize(vN);
  if (!gl_FrontFacing) n = -n;
  vec3 v = normalize(cameraPosition - vW);
  float ndv = clamp(abs(dot(n, v)), 0.0, 1.0);
  float g = 1.0 - ndv;
  float fres = 0.04 + 0.96 * pow(g, 5.0);
  vec3 tr = vec3(
    studio(refr(-v, n, 0.694)).r,
    studio(refr(-v, n, 0.676)).g,
    studio(refr(-v, n, 0.652)).b
  );
  vec3 bounce = studio(reflect(refr(-v, n, 0.67), vec3(0.0, 0.0, 1.0)));
  vec3 body = mix(tr, bounce, 0.3);
  // Facet shading from a key light above left: facets turned to it glow lilac-white, facets
  // turned away fall to deep violet. Absorption is bluer than the accent, so the glass reads
  // violet rather than magenta; it deepens towards the base.
  vec3 key = normalize(vec3(-0.55 + uLight.x * 0.45, 0.62 - uLight.y * 0.35, 0.58));
  float lit = dot(n, key) - smoothstep(0.3, -1.1, vL.y) * 0.22;
  vec3 shade = lit < 0.45
    ? mix(vec3(0.17, 0.05, 0.4), vec3(0.52, 0.32, 0.97), smoothstep(-0.35, 0.45, lit))
    : mix(vec3(0.52, 0.32, 0.97), vec3(0.93, 0.88, 1.0), smoothstep(0.45, 0.95, lit));
  body *= shade;
  // Light bands caught inside the glass, split into colour at their edges (dispersion);
  // they drift with the pointer.
  float bp = (vL.x * 1.1 + vL.y * 0.9) * 2.4 + uLight.x * 1.6 - uLight.y * 0.8;
  body += vec3(
    smoothstep(0.86, 1.0, sin(bp)),
    smoothstep(0.86, 1.0, sin(bp + 0.14)),
    smoothstep(0.86, 1.0, sin(bp + 0.28))
  ) * 0.5;
  float aBody = mix(0.4, 0.97, pow(g, 1.1));
  if (uBack > 0.5) {
    body = mix(body, uDeep, 0.55);
    aBody *= 0.55;
  }
  vec3 refl = studio(reflect(-v, n));
  vec3 col = body * aBody + refl * fres * 0.9 + uHi * pow(g, 3.0) * 0.35;
  float a = clamp(aBody + fres * 0.25, 0.0, 1.0);
  // Lit facet edges: bright violet with a white core on the front, dimmer seen through.
  float edgeLine = crease() * (uBack > 0.5 ? 0.45 : 1.0);
  vec3 edgeCol = mix(uViolet * 1.35, vec3(1.0), 0.25 + 0.35 * fres);
  col = mix(col, edgeCol, edgeLine);
  a = mix(a, 1.0, edgeLine);
  gl_FragColor = vec4(col, a) * uOpacity;
}`

/**
 * Chapter glass: the same studio and tint, refracting the rendered scene behind it (tBack).
 * uAlpha fades the letter in over the backdrop without blending passes.
 */
export const GLASS_FRAG_CHAPTER = /* glsl */ `
precision highp float;
varying vec3 vN;
varying vec3 vW;
varying vec3 vL;
uniform sampler2D tBack;
uniform vec2 uRes;
uniform float uAlpha;
${STUDIO}
void main(){
  vec2 uv = gl_FragCoord.xy / uRes;
  vec3 n = normalize(vN);
  vec3 v = normalize(cameraPosition - vW);
  float ndv = clamp(abs(dot(n, v)), 0.0, 1.0);
  float fres = 0.04 + 0.96 * pow(1.0 - ndv, 4.0);
  vec2 off = n.xy * 0.1 + (uv - 0.5) * 0.03;
  vec3 back = vec3(
    texture2D(tBack, uv - off * 0.82).r,
    texture2D(tBack, uv - off).g,
    texture2D(tBack, uv - off * 1.22).b
  );
  vec3 env = studio(refr(-v, n, 0.67));
  vec3 body = back * (uViolet * 0.9 + 0.3) + env * uViolet * 0.55;
  body = mix(body, uDeep * 0.7, smoothstep(0.1, -1.1, vL.y) * 0.35);
  float band = sin((vL.x * 1.15 + vL.y * 0.85) * 2.6 + uLight.x * 1.8 - uLight.y);
  body += uHi * smoothstep(0.82, 1.0, band) * 0.22;
  vec3 col = mix(body, studio(reflect(-v, n)), fres * 0.85);
  col += uHi * pow(1.0 - ndv, 2.4) * 0.5;
  col = mix(texture2D(tBack, uv).rgb, col, uAlpha);
  gl_FragColor = vec4(col, 1.0);
}`

/** Raw display values: these shaders write colour straight to the canvas, with no colour-space pass. */
export const rawColor = (css: string) => new THREE.Color().setStyle(css, THREE.LinearSRGBColorSpace)

export function glassUniforms(amb: string) {
  return {
    uViolet: { value: rawColor(GLASS_COLORS.violet) },
    uDeep: { value: rawColor(GLASS_COLORS.deep) },
    uHi: { value: rawColor(GLASS_COLORS.highlight) },
    uAmb: { value: rawColor(amb) },
    uLight: { value: new THREE.Vector2() },
  }
}
