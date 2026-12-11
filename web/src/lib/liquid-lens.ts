"use client";

/*!
 * LiquidLens — liquid-lens.ts (core refraction engine)
 * Based on https://github.com/DevBehindYou/LiquidLens (MIT License, Copyright (c) 2026 Ashutosh Sharma)
 *
 * Produces genuine edge refraction by generating a per-element SVG displacement
 * map (convex squircle + Snell's law) and applying it as a `backdrop-filter`,
 * layered with specular rim highlights and pointer-reactive sheen.
 *
 * Browser support:
 * - Chromium (Chrome / Edge / Brave / Arc / Opera): full SVG backdrop refraction + blur + specular
 * - Safari & Firefox: graceful fallback to blur + saturation + specular rim
 */

export type LiquidLensOptions = {
  /** feDisplacementMap scale (px) — edge refraction bend strength. Recommended: 12–34. */
  refraction: number;
  /** Width (px) of the curved refracting bezel band around the element edge. Recommended: 14–32. */
  bezel: number;
  /** Backdrop blur (px). Keep low (0–4) so edge refraction stays crisp and visible. */
  blur: number;
  /** Backdrop color saturation multiplier. Recommended: 1.4–2.0. */
  saturation: number;
  /** Rim and pointer-sheen specular highlight intensity (0..1.5). */
  specular: number;
  /** Base HSL hue (0..360) for glass tint. UniMe emerald default: 162. */
  tintHue: number;
  /** Optional tint alpha override (0..0.9). Leave null to let light/dark CSS tokens control opacity. */
  tintOpacity: number | null;
  /** Max canvas bitmap dimension (px) for displacement maps (performance cap). */
  quality: number;
  /** When true, specular highlight also responds to mobile DeviceOrientation tilt. */
  tilt: boolean;
};

/**
 * Default UniMe LiquidLens tuning.
 * Edit values here to customize glass refraction across all popups, drawers, and modals,
 * or override per element via `data-lg-refraction`, `data-lg-bezel`, `data-lg-blur`, `data-lg-saturation`.
 */
export const UNIME_LIQUID_LENS_CONFIG: LiquidLensOptions = {
  refraction: 28,
  bezel: 28,
  blur: 6,
  saturation: 1.9,
  specular: 1.05,
  tintHue: 162,
  tintOpacity: null,
  quality: 360,
  tilt: false,
};

const SVG_NS = "http://www.w3.org/2000/svg";

let filterRoot: SVGSVGElement | null = null;
let uid = 0;
let initialized = false;
let pointerBound = false;
let rafId: number | null = null;
let resizeObserver: ResizeObserver | null = null;
let mutationObserver: MutationObserver | null = null;

const state: LiquidLensOptions = { ...UNIME_LIQUID_LENS_CONFIG };

function clamp(v: number, a: number, b: number): number {
  return Math.min(Math.max(v, a), b);
}

function parseNum(v: string | undefined, fallback: number): number {
  if (v == null || v === "") return fallback;
  const n = Number.parseFloat(v);
  return Number.isNaN(n) ? fallback : n;
}

/* 1D refraction profile of a convex squircle edge (normalized 0..1) */
function buildProfile(samples: number): number[] {
  const height = (u: number) => {
    const c = clamp(u, 0, 1);
    return Math.pow(1 - Math.pow(1 - c, 4), 0.25);
  };
  const eps = 0.001;
  const n = 1 / 1.5; // air (1.0) -> glass (1.5)
  const arr: number[] = [];
  let max = 0;
  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const slope = (height(t + eps) - height(t - eps)) / (2 * eps);
    const th1 = Math.atan(slope);
    const th2 = Math.asin(Math.min(1, n * Math.sin(th1)));
    const d = Math.tan(th1 - th2);
    arr.push(d);
    if (d > max) max = d;
  }
  return arr.map((v) => (max > 0 ? v / max : 0));
}

const PROFILE = buildProfile(128);

function sampleProfile(t: number): number {
  const x = clamp(t, 0, 1) * (PROFILE.length - 1);
  const i = Math.floor(x);
  const fr = x - i;
  return PROFILE[i] * (1 - fr) + PROFILE[Math.min(i + 1, PROFILE.length - 1)] * fr;
}

/* Signed distance to a rounded rectangle (negative = inside) */
function sdRoundRect(x: number, y: number, w: number, h: number, r: number): number {
  const qx = Math.abs(x - w / 2) - (w / 2 - r);
  const qy = Math.abs(y - h / 2) - (h / 2 - r);
  const ax = Math.max(qx, 0);
  const ay = Math.max(qy, 0);
  return Math.hypot(ax, ay) + Math.min(Math.max(qx, qy), 0) - r;
}

export function makeDisplacementMap(
  w: number,
  h: number,
  radius: number,
  bezel: number
): string {
  const s = Math.min(1, state.quality / Math.max(w, h));
  const W = Math.max(8, Math.round(w * s));
  const H = Math.max(8, Math.round(h * s));
  const R = Math.max(1, radius * s);
  const B = Math.max(2, bezel * s);
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  const img = ctx.createImageData(W, H);
  const d = img.data;

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const idx = (y * W + x) * 4;
      const dist = sdRoundRect(x + 0.5, y + 0.5, W, H, R);
      const depth = -dist;
      let rx = 0;
      let ry = 0;
      if (dist < 0 && depth < B) {
        const t = depth / B;
        const mag = sampleProfile(t);
        const gx =
          sdRoundRect(x + 1.5, y + 0.5, W, H, R) - sdRoundRect(x - 0.5, y + 0.5, W, H, R);
        const gy =
          sdRoundRect(x + 0.5, y + 1.5, W, H, R) - sdRoundRect(x + 0.5, y - 0.5, W, H, R);
        const gl = Math.hypot(gx, gy) || 1;
        rx = (gx / gl) * mag;
        ry = (gy / gl) * mag;
      }
      d[idx] = 128 + rx * 127;
      d[idx + 1] = 128 + ry * 127;
      d[idx + 2] = 128;
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas.toDataURL();
}

function ensureFilterRoot(): SVGSVGElement {
  if (filterRoot && document.body.contains(filterRoot)) return filterRoot;
  filterRoot = document.createElementNS(SVG_NS, "svg");
  filterRoot.setAttribute("aria-hidden", "true");
  filterRoot.setAttribute("id", "lg-filter-root");
  filterRoot.style.cssText =
    "position:absolute;width:0;height:0;overflow:hidden;pointer-events:none";
  document.body.appendChild(filterRoot);
  return filterRoot;
}

function reducedTransparency(): boolean {
  return (
    typeof window !== "undefined" &&
    Boolean(window.matchMedia?.("(prefers-reduced-transparency: reduce)").matches)
  );
}

function radiusOf(el: HTMLElement): number {
  return Number.parseFloat(getComputedStyle(el).borderTopLeftRadius) || 20;
}

export function apply(el: HTMLElement, opts?: Partial<LiquidLensOptions>): void {
  if (typeof window === "undefined" || reducedTransparency()) return;
  const root = ensureFilterRoot();
  const ds = el.dataset;

  const refraction = parseNum(ds.lgRefraction, opts?.refraction ?? state.refraction);
  const bezelOpt = parseNum(ds.lgBezel, opts?.bezel ?? state.bezel);
  const blurOpt = parseNum(ds.lgBlur, opts?.blur ?? state.blur);
  const satOpt = parseNum(ds.lgSaturation, opts?.saturation ?? state.saturation);

  const rect = el.getBoundingClientRect();
  const w = Math.round(rect.width);
  const h = Math.round(rect.height);
  if (w < 8 || h < 8) return;

  const isClear = el.classList.contains("lg-clear") || ds.glassVariant === "clear";
  const radius = Math.min(radiusOf(el), Math.min(w, h) / 2);
  const bezel = Math.min(bezelOpt, Math.min(w, h) / 2 - 1);
  const scale = isClear ? refraction * 0.5 : refraction;

  let id = ds.lgId;
  if (!id) {
    id = `lg${uid++}`;
    ds.lgId = id;
  }

  const map = makeDisplacementMap(w, h, radius, Math.max(2, bezel));
  if (!map) return;

  const existing = document.getElementById(id);
  if (existing) existing.remove();

  const filter = document.createElementNS(SVG_NS, "filter");
  filter.setAttribute("id", id);
  filter.setAttribute("color-interpolation-filters", "sRGB");
  filter.setAttribute("x", "0");
  filter.setAttribute("y", "0");
  filter.setAttribute("width", "100%");
  filter.setAttribute("height", "100%");
  filter.innerHTML =
    `<feImage href="${map}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none" result="m"/>` +
    `<feDisplacementMap in="SourceGraphic" in2="m" scale="${scale}" xChannelSelector="R" yChannelSelector="G"/>`;
  root.appendChild(filter);

  const blur = isClear ? Math.min(blurOpt, 2) : blurOpt;
  const sat = isClear ? 1.4 : satOpt;
  const fx = `blur(${blur}px) saturate(${sat}) url(#${id})`;
  el.style.setProperty("-webkit-backdrop-filter", fx);
  el.style.backdropFilter = fx;
}

function cleanupRemovedNode(node: Node): void {
  if (!(node instanceof HTMLElement)) return;
  const targets: HTMLElement[] = [];
  if (node.matches("[data-glass]")) targets.push(node);
  node.querySelectorAll<HTMLElement>("[data-glass]").forEach((el) => targets.push(el));
  for (const el of targets) {
    resizeObserver?.unobserve(el);
    const id = el.dataset.lgId;
    if (id) {
      document.getElementById(id)?.remove();
    }
  }
}

function registerAddedNode(node: Node): void {
  if (!(node instanceof HTMLElement)) return;
  const targets: HTMLElement[] = [];
  if (node.matches("[data-glass]")) targets.push(node);
  node.querySelectorAll<HTMLElement>("[data-glass]").forEach((el) => targets.push(el));
  if (targets.length === 0) return;

  for (const el of targets) {
    resizeObserver?.observe(el);
  }
  requestAnimationFrame(() => {
    for (const el of targets) {
      if (document.body.contains(el)) apply(el);
    }
  });
}

function setVars(): void {
  if (typeof document === "undefined") return;
  const r = document.documentElement.style;
  r.setProperty("--lg-blur", `${state.blur}px`);
  r.setProperty("--lg-sat", String(state.saturation));
  r.setProperty("--lg-spec", String(state.specular));
  r.setProperty("--lg-tint-h", String(state.tintHue));
  if (state.tintOpacity !== null) {
    r.setProperty("--lg-tint-a", String(state.tintOpacity));
  }
}

export function applyAll(): void {
  if (typeof document === "undefined") return;
  document.querySelectorAll<HTMLElement>("[data-glass]").forEach((el) => apply(el));
}

function schedule(): void {
  if (typeof window === "undefined") return;
  if (rafId !== null) cancelAnimationFrame(rafId);
  rafId = requestAnimationFrame(() => {
    rafId = null;
    applyAll();
  });
}

export function set(partial: Partial<LiquidLensOptions>): void {
  Object.assign(state, partial);
  setVars();
  schedule();
}

function onPointer(e: PointerEvent): void {
  const r = document.documentElement.style;
  const w = window.innerWidth || 1;
  const h = window.innerHeight || 1;
  r.setProperty("--lg-lx", `${((e.clientX / w) * 100).toFixed(1)}%`);
  r.setProperty("--lg-ly", `${((e.clientY / h) * 100).toFixed(1)}%`);
  r.setProperty("--lg-edge", `${(90 + (e.clientX / w - 0.5) * 80).toFixed(0)}deg`);
}

function onTilt(e: DeviceOrientationEvent): void {
  const r = document.documentElement.style;
  const gx = clamp((e.gamma ?? 0) / 45, -1, 1);
  const gy = clamp((e.beta ?? 0) / 45, -1, 1);
  r.setProperty("--lg-lx", `${(50 + gx * 40).toFixed(1)}%`);
  r.setProperty("--lg-ly", `${(30 + gy * 40).toFixed(1)}%`);
}

function bindMotion(): void {
  if (pointerBound || typeof window === "undefined") return;
  pointerBound = true;
  window.addEventListener("pointermove", onPointer, { passive: true });
  if (state.tilt && "DeviceOrientationEvent" in window) {
    window.addEventListener("deviceorientation", onTilt, { passive: true });
  }
}

export function init(opts?: Partial<LiquidLensOptions>): typeof LiquidLens {
  if (typeof window === "undefined") return LiquidLens;
  Object.assign(state, opts);
  setVars();
  bindMotion();

  if (!initialized) {
    initialized = true;
    window.addEventListener("resize", schedule, { passive: true });

    if ("ResizeObserver" in window) {
      resizeObserver = new ResizeObserver(schedule);
      document
        .querySelectorAll<HTMLElement>("[data-glass]")
        .forEach((el) => resizeObserver?.observe(el));
    }

    if ("MutationObserver" in window) {
      mutationObserver = new MutationObserver((mutations) => {
        for (const m of mutations) {
          m.removedNodes.forEach(cleanupRemovedNode);
          m.addedNodes.forEach(registerAddedNode);
        }
      });
      mutationObserver.observe(document.body, { childList: true, subtree: true });
    }

    if (document.fonts?.ready) {
      void document.fonts.ready.then(schedule);
    }

    // Expose globals so you can live-tune in DevTools: LiquidLens.set({ refraction: 28, blur: 2 })
    (window as unknown as Record<string, unknown>).LiquidLens = LiquidLens;
    (window as unknown as Record<string, unknown>).LiquidGlass = LiquidLens;
  }

  applyAll();
  setTimeout(applyAll, 160);
  return LiquidLens;
}

export function destroy(): void {
  if (typeof window === "undefined") return;
  if (rafId !== null) {
    cancelAnimationFrame(rafId);
    rafId = null;
  }
  resizeObserver?.disconnect();
  resizeObserver = null;
  mutationObserver?.disconnect();
  mutationObserver = null;
  window.removeEventListener("resize", schedule);
  window.removeEventListener("pointermove", onPointer);
  window.removeEventListener("deviceorientation", onTilt);
  filterRoot?.remove();
  filterRoot = null;
  pointerBound = false;
  initialized = false;
}

export const LiquidLens = {
  init,
  apply,
  applyAll,
  set,
  refresh: apply,
  destroy,
  state,
  makeDisplacementMap,
  defaults: UNIME_LIQUID_LENS_CONFIG,
};

export const LiquidGlass = LiquidLens;
export default LiquidLens;
