import * as THREE from "three";
import {
  buildGlassAGeometry,
  CAMERA,
  GLASS_COLORS,
  GLASS_FRAG_HERO,
  GLASS_VERT,
  glassUniforms,
  OPENER,
  openerFit,
  rawColor,
} from "@/components/ui/glass-a";

/** A rectangle in the canvas's CSS pixels. */
export type GlassBox = { x: number; y: number; w: number; h: number };

export type GlassFrame = {
  /** Canvas size in CSS pixels. */
  width: number;
  height: number;
  /** Where the A rests: its slot in the headline, in canvas pixels. */
  box: GlassBox;
  /** Load: 0 hidden, 1 settled in place. */
  intro: number;
  /** Scroll, first part: the A lifts out of the word (0..1, eased). */
  lift: number;
  /** Scroll, second part: the A flies to the work chapter's opener pose (0..1, eased). */
  flight: number;
  /** Smoothed pointer, -1..1. */
  tiltX: number;
  tiltY: number;
  /** Pointer shift in CSS pixels, shared with the avatar so the contact holds. */
  shiftX: number;
  shiftY: number;
  opacity: number;
  /** Studio ambience: 0 paper (hero), 1 night (work chapter). */
  night: number;
  /**
   * Page loader: 1 the A stands in the loader's prism box (stageBox, same rest pose, so the
   * loader's still render matches it), 0 in its slot. In between it arcs toward the viewer.
   */
  stage: number;
  stageBox: GlassBox;
  /** Extra turn about the vertical axis, in radians (whole turns look like rest). */
  spin: number;
};

const REST = { rx: 0.06, ry: -0.4, rz: 0 };
const TAN = Math.tan(THREE.MathUtils.degToRad(CAMERA.fov / 2));

export type GlassEngine = ReturnType<typeof createGlassEngine>;

export function createGlassEngine(canvas: HTMLCanvasElement, { maxDpr }: { maxDpr: number }) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    premultipliedAlpha: true,
    powerPreference: "high-performance",
  });
  renderer.setClearColor(0x000000, 0);
  renderer.autoClear = false;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(CAMERA.fov, 1, 0.1, 100);
  camera.position.set(0, 0, CAMERA.z);

  const geo = buildGlassAGeometry();
  const shared = { ...glassUniforms(GLASS_COLORS.paper), uOpacity: { value: 1 } };
  const paper = rawColor(GLASS_COLORS.paper);
  const night = rawColor(GLASS_COLORS.dusk);
  const material = (side: THREE.Side, back: number) =>
    new THREE.ShaderMaterial({
      vertexShader: GLASS_VERT,
      fragmentShader: GLASS_FRAG_HERO,
      uniforms: { ...shared, uBack: { value: back } },
      side,
      transparent: true,
      premultipliedAlpha: true,
      depthWrite: false,
    });
  const backMat = material(THREE.BackSide, 1);
  const frontMat = material(THREE.FrontSide, 0);
  const group = new THREE.Group();
  const backMesh = new THREE.Mesh(geo, backMat);
  const frontMesh = new THREE.Mesh(geo, frontMat);
  backMesh.renderOrder = 0;
  frontMesh.renderOrder = 1;
  group.add(backMesh, frontMesh);
  scene.add(group);

  let width = 1;
  let height = 1;
  let dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
  const dprFloor = Math.min(1, dpr);
  let lost = false;

  const setSize = (w: number, h: number) => {
    if (w === width && h === height) return;
    width = Math.max(1, w);
    height = Math.max(1, h);
    renderer.setPixelRatio(dpr);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  };

  const lerp = THREE.MathUtils.lerp;
  const corner = new THREE.Vector3();
  const box3 = geo.boundingBox ?? new THREE.Box3();

  const pose = (f: GlassFrame) => {
    const k = (2 * CAMERA.z * TAN) / f.height; // world units per pixel at z = 0
    const e = f.intro;
    const settle = 1 - e;
    // Rest: centred on the slot (the letter's own bounds).
    const cx = f.box.x + f.box.w * 0.5 + f.shiftX;
    const cy = f.box.y + f.box.h * 0.5 + f.shiftY + settle * f.box.h * 0.2;
    const lift = f.lift;
    let x = (cx - f.width / 2) * k - lift * f.box.h * k * 0.1;
    let y = (f.height / 2 - cy) * k + lift * f.box.h * k * 0.32;
    let z = 0;
    let s = ((f.box.h * k) / 2) * (0.9 + 0.1 * e) * (1 + lift * 0.06);
    const calm = 1 - lift;
    let rx = REST.rx + f.tiltY * 0.08 * calm;
    let ry = REST.ry - settle * 1.75 + f.tiltX * 0.14 * calm - lift * 0.32;
    let rz = REST.rz + settle * 0.12 + lift * 0.07;

    const fl = f.flight;
    if (fl > 0) {
      const fit = openerFit(f.width / f.height);
      x = lerp(x, 0, fl);
      y = lerp(y, OPENER.y, fl);
      z = lerp(z, OPENER.z, fl);
      s = lerp(s, OPENER.scale * fit, fl);
      rx = lerp(rx, 0, fl);
      ry = lerp(ry, 0, fl);
      rz = lerp(rz, 0, fl);
    }
    const st = f.stage;
    if (st > 0) {
      const b = f.stageBox;
      x = lerp(x, (b.x + b.w * 0.5 - f.width / 2) * k, st);
      y = lerp(y, (f.height / 2 - (b.y + b.h * 0.5)) * k, st);
      s = lerp(s, (b.h * k) / 2, st);
      z += Math.sin(Math.PI * st) * 0.7;
    }
    ry += f.spin;

    group.position.set(x, y, z);
    group.rotation.set(rx, ry, rz);
    group.scale.setScalar(s);
  };

  /** Screen-space bounds of the letter (CSS px, bottom-left origin) for the scissor. */
  const scissor = () => {
    group.updateMatrixWorld(true);
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (let i = 0; i < 8; i++) {
      corner
        .set(i & 1 ? box3.max.x : box3.min.x, i & 2 ? box3.max.y : box3.min.y, i & 4 ? box3.max.z : box3.min.z)
        .applyMatrix4(group.matrixWorld)
        .project(camera);
      minX = Math.min(minX, corner.x);
      maxX = Math.max(maxX, corner.x);
      minY = Math.min(minY, corner.y);
      maxY = Math.max(maxY, corner.y);
    }
    const pad = 6;
    const x0 = Math.max(0, Math.floor(((minX + 1) / 2) * width) - pad);
    const y0 = Math.max(0, Math.floor(((minY + 1) / 2) * height) - pad);
    const x1 = Math.min(width, Math.ceil(((maxX + 1) / 2) * width) + pad);
    const y1 = Math.min(height, Math.ceil(((maxY + 1) / 2) * height) + pad);
    return { x: x0, y: y0, w: Math.max(0, x1 - x0), h: Math.max(0, y1 - y0) };
  };

  // Adaptive resolution: if continuous rendering cannot hold ~50 fps, step the pixel ratio
  // down (never below 1, or the device's own ratio if lower).
  let lastDraw = 0;
  let slowFrames = 0;
  let sampled = 0;

  const draw = (f: GlassFrame, now = performance.now()) => {
    if (lost) return;
    setSize(f.width, f.height);
    pose(f);
    shared.uOpacity.value = f.opacity;
    shared.uLight.value.set(f.tiltX, f.tiltY);
    shared.uAmb.value.copy(paper).lerp(night, f.night);
    const sc = scissor();
    renderer.setScissorTest(true);
    renderer.setScissor(sc.x, sc.y, sc.w, sc.h);
    renderer.clear();
    if (sc.w > 0 && sc.h > 0 && f.opacity > 0.001) renderer.render(scene, camera);
    renderer.setScissorTest(false);

    const gap = now - lastDraw;
    lastDraw = now;
    if (gap > 0 && gap < 100) {
      sampled++;
      if (gap > 21) slowFrames++;
      if (sampled >= 40) {
        if (slowFrames > 24 && dpr > dprFloor + 0.01) {
          dpr = Math.max(dprFloor, dpr - 0.25);
          renderer.setPixelRatio(dpr);
          renderer.setSize(width, height, false);
        }
        sampled = 0;
        slowFrames = 0;
      }
    }
  };

  /** Renders one frame and returns the area around the A as a PNG (the static poster). */
  const snapshot = (f: GlassFrame, bleed: number) => {
    draw(f);
    const b = f.box;
    const sx = (b.x - b.w * bleed) * dpr;
    const sy = (b.y - b.h * bleed) * dpr;
    const sw = b.w * (1 + bleed * 2) * dpr;
    const sh = b.h * (1 + bleed * 2) * dpr;
    const out = document.createElement("canvas");
    out.width = Math.round(sw);
    out.height = Math.round(sh);
    out.getContext("2d")?.drawImage(canvas, sx, sy, sw, sh, 0, 0, out.width, out.height);
    return out.toDataURL("image/png");
  };

  const onLost = (event: Event) => {
    event.preventDefault();
    lost = true;
  };
  const onRestored = () => {
    lost = false;
  };
  canvas.addEventListener("webglcontextlost", onLost);
  canvas.addEventListener("webglcontextrestored", onRestored);

  /**
   * Marks everything drawn so far and returns a check that turns true once the GPU has finished
   * it (a WebGL2 fence, polled without blocking; WebGL1 assumes a few frames). The first frames at
   * a new size can take the GPU a while, and until they finish the canvas shows nothing new.
   */
  const settled = () => {
    const gl = renderer.getContext();
    if (typeof WebGL2RenderingContext !== "undefined" && gl instanceof WebGL2RenderingContext) {
      let sync: WebGLSync | null = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      return () => {
        if (!sync) return true;
        if (gl.getSyncParameter(sync, gl.SYNC_STATUS) !== gl.SIGNALED) return false;
        gl.deleteSync(sync);
        sync = null;
        return true;
      };
    }
    let frames = 0;
    return () => ++frames > 3;
  };

  return {
    draw,
    snapshot,
    settled,
    /** Compiles both passes up front (in parallel where supported), so no frame stalls on it. */
    compile: () => renderer.compileAsync(scene, camera),
    get lost() {
      return lost;
    },
    dispose() {
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", onRestored);
      geo.dispose();
      backMat.dispose();
      frontMat.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
