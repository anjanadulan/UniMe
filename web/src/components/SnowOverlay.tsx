"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

type Flake = {
  x: number;
  y: number;
  z: number;
  r: number;
  v: number;
  a: number;
  p: number;
  f: number;
  sw: number;
};

const BASE_WIND = 14;
const MAX_PILE_PX = 16;

function buildFlakeSprite(isDark: boolean): HTMLCanvasElement {
  const sprite = document.createElement("canvas");
  sprite.width = 32;
  sprite.height = 32;
  const ctx = sprite.getContext("2d");
  if (!ctx) return sprite;

  const grad = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
  if (isDark) {
    grad.addColorStop(0, "rgba(255, 255, 255, 1)");
    grad.addColorStop(0.45, "rgba(236, 248, 255, 0.8)");
    grad.addColorStop(1, "rgba(236, 248, 255, 0)");
  } else {
    grad.addColorStop(0, "rgba(126, 174, 192, 0.92)");
    grad.addColorStop(0.45, "rgba(170, 210, 224, 0.65)");
    grad.addColorStop(1, "rgba(170, 210, 224, 0)");
  }

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 32, 32);
  return sprite;
}

function targetFlakeCount(width: number): number {
  if (width >= 1024) return 140;
  if (width >= 640) return 95;
  return 65;
}

function createFlake(width: number, height: number, anywhere: boolean): Flake {
  const z = Math.pow(Math.random(), 2.2);
  const near = Math.random() < 0.012;
  return {
    x: Math.random() * width,
    y: anywhere ? Math.random() * height : -30,
    z,
    r: near ? 8 + Math.random() * 7 : 1.1 + z * 3.4,
    v: near ? 105 + Math.random() * 50 : 20 + z * 62,
    a: near ? 0.2 : 0.32 + z * 0.54,
    p: Math.random() * 6.283,
    f: 0.6 + Math.random() * 1.5,
    sw: 6 + Math.random() * 20,
  };
}

export default function SnowOverlay() {
  const pathname = usePathname();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const isExcluded =
    pathname === "/admin" || Boolean(pathname?.startsWith("/admin/"));
  const allowPile =
    pathname !== "/chat" &&
    !pathname?.startsWith("/chat/") &&
    pathname !== "/ai" &&
    !pathname?.startsWith("/ai/");

  useEffect(() => {
    if (isExcluded) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (motionQuery.matches) return;

    let width = 0;
    let height = 0;
    let ground = new Float32Array(1);
    let flakes: Flake[] = [];
    let t = 0;
    let last = 0;
    let rafId = 0;
    let paused = document.visibilityState === "hidden";

    let isDark = document.documentElement.dataset.theme === "dark";
    let sprite = buildFlakeSprite(isDark);

    const themeObserver = new MutationObserver(() => {
      const nextDark = document.documentElement.dataset.theme === "dark";
      if (nextDark !== isDark) {
        isDark = nextDark;
        sprite = buildFlakeSprite(isDark);
      }
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ground = new Float32Array(Math.ceil(width / 4) + 1);
      flakes = [];
      const count = targetFlakeCount(width);
      for (let i = 0; i < count; i++) {
        flakes.push(createFlake(width, height, true));
      }
    };

    const draw = (dt: number) => {
      const target = targetFlakeCount(width);
      while (flakes.length < target) {
        flakes.push(createFlake(width, height, true));
      }
      if (flakes.length > target) {
        flakes.length = target;
      }

      t += dt;
      const wind =
        BASE_WIND * (1 + 0.6 * Math.sin(t * 0.37) + 0.4 * Math.sin(t * 0.91 + 2));

      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < flakes.length; i++) {
        const k = flakes[i];
        k.y += k.v * dt;
        k.x += (wind * (0.3 + k.z) + Math.sin(t * k.f + k.p) * k.sw) * dt;

        if (k.x < -30) k.x += width + 60;
        else if (k.x > width + 30) k.x -= width + 60;

        const col = Math.max(0, Math.min(ground.length - 1, (k.x / 4) | 0));
        if (k.y > height - (allowPile ? ground[col] : 0)) {
          if (allowPile && k.z > 0.2 && k.r < 7.5) {
            for (let j = -4; j <= 4; j++) {
              const q = col + j;
              if (q >= 0 && q < ground.length && ground[q] < MAX_PILE_PX) {
                ground[q] += k.r * 0.045 * (1 - Math.abs(j) / 5);
              }
            }
          }
          flakes[i] = createFlake(width, height, false);
          continue;
        }

        ctx.globalAlpha = k.a;
        ctx.drawImage(sprite, k.x - k.r * 1.5, k.y - k.r * 1.5, k.r * 3, k.r * 3);
      }

      ctx.globalAlpha = 1;

      if (allowPile && ground.length > 2) {
        for (let i = 1; i < ground.length - 1; i++) {
          ground[i] += ((ground[i - 1] + ground[i + 1]) / 2 - ground[i]) * 0.1;
        }
        ctx.beginPath();
        ctx.moveTo(0, height);
        for (let i = 0; i < ground.length; i++) {
          ctx.lineTo(i * 4, height - ground[i]);
        }
        ctx.lineTo(width, height);
        ctx.closePath();
        ctx.fillStyle = isDark
          ? "rgba(230, 242, 250, 0.24)"
          : "rgba(170, 206, 218, 0.26)";
        ctx.fill();
      }
    };

    const loop = (now: number) => {
      const dt = last ? Math.min((now - last) / 1000, 0.05) : 0;
      last = now;
      if (!paused) {
        draw(dt);
      }
      rafId = window.requestAnimationFrame(loop);
    };

    const onVisibility = () => {
      paused = document.visibilityState === "hidden";
      if (!paused) last = 0;
    };

    const onMotionChange = (event: MediaQueryListEvent) => {
      if (event.matches) {
        paused = true;
        ctx.clearRect(0, 0, width, height);
      } else {
        paused = document.visibilityState === "hidden";
        last = 0;
      }
    };

    resize();
    window.addEventListener("resize", resize, { passive: true });
    document.addEventListener("visibilitychange", onVisibility);
    motionQuery.addEventListener("change", onMotionChange);
    rafId = window.requestAnimationFrame(loop);

    return () => {
      window.cancelAnimationFrame(rafId);
      themeObserver.disconnect();
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVisibility);
      motionQuery.removeEventListener("change", onMotionChange);
    };
  }, [isExcluded, allowPile]);

  if (isExcluded) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{
        position: "fixed",
        inset: 0,
        width: "100%",
        height: "100%",
        pointerEvents: "none",
        zIndex: 102,
      }}
    />
  );
}
