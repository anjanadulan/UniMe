"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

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
const FRAME_INTERVAL_MS = 1000 / 30;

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
    // Crisp bright snow core with a whisper-soft cool winter rim so flakes pop naturally over the overcast veil
    grad.addColorStop(0, "rgba(255, 255, 255, 1)");
    grad.addColorStop(0.5, "rgba(246, 251, 255, 0.92)");
    grad.addColorStop(0.76, "rgba(148, 178, 192, 0.34)");
    grad.addColorStop(1, "rgba(148, 178, 192, 0)");
  }

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 32, 32);
  return sprite;
}

function targetFlakeCount(width: number): number {
  if (width >= 1024) return 90;
  if (width >= 640) return 65;
  return 45;
}

function resetFlake(flake: Flake, width: number, height: number, anywhere: boolean): void {
  const z = Math.pow(Math.random(), 2.2);
  const near = Math.random() < 0.012;
  flake.x = Math.random() * width;
  flake.y = anywhere ? Math.random() * height : -30;
  flake.z = z;
  flake.r = near ? 8 + Math.random() * 7 : 1.1 + z * 3.4;
  flake.v = near ? 105 + Math.random() * 50 : 20 + z * 62;
  flake.a = near ? 0.2 : 0.32 + z * 0.54;
  flake.p = Math.random() * 6.283;
  flake.f = 0.6 + Math.random() * 1.5;
  flake.sw = 6 + Math.random() * 20;
}

function createFlake(width: number, height: number, anywhere: boolean): Flake {
  const flake: Flake = { x: 0, y: 0, z: 0, r: 0, v: 0, a: 0, p: 0, f: 0, sw: 0 };
  resetFlake(flake, width, height, anywhere);
  return flake;
}

export default function SnowOverlay() {
  const pathname = usePathname();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [showLightVeil, setShowLightVeil] = useState(false);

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
    if (motionQuery.matches) {
      setShowLightVeil(false);
      return;
    }

    let width = 0;
    let height = 0;
    let ground = new Float32Array(1);
    let flakes: Flake[] = [];
    let hasPile = false;
    let t = 0;
    let last = 0;
    let rafId = 0;
    let paused = document.visibilityState === "hidden";
    let disposed = false;
    let bootTimeout: ReturnType<typeof setTimeout> | null = null;
    let bootIdleHandle = 0;

    let isDark = document.documentElement.dataset.theme === "dark";
    setShowLightVeil(!isDark);
    let sprite = buildFlakeSprite(isDark);

    const themeObserver = new MutationObserver(() => {
      const nextDark = document.documentElement.dataset.theme === "dark";
      if (nextDark !== isDark) {
        isDark = nextDark;
        setShowLightVeil(!isDark);
        sprite = buildFlakeSprite(isDark);
      }
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.max(1, width);
      canvas.height = Math.max(1, height);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ground = new Float32Array(Math.ceil(width / 4) + 1);
      hasPile = false;
      flakes = [];
      const count = targetFlakeCount(width);
      for (let i = 0; i < count; i++) {
        flakes.push(createFlake(width, height, true));
      }
    };

    const draw = (dt: number) => {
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
                hasPile = true;
              }
            }
          }
          resetFlake(k, width, height, false);
          continue;
        }

        ctx.globalAlpha = k.a;
        ctx.drawImage(sprite, k.x - k.r * 1.5, k.y - k.r * 1.5, k.r * 3, k.r * 3);
      }

      ctx.globalAlpha = 1;

      if (allowPile && hasPile && ground.length > 2) {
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
          : "rgba(255, 255, 255, 0.72)";
        ctx.fill();
      }
    };

    const loop = (now: number) => {
      if (paused || disposed) {
        rafId = 0;
        return;
      }
      if (last && now - last < FRAME_INTERVAL_MS) {
        rafId = window.requestAnimationFrame(loop);
        return;
      }
      const dt = last ? Math.min((now - last) / 1000, 0.06) : 1 / 30;
      last = now;
      draw(dt);
      rafId = window.requestAnimationFrame(loop);
    };

    const startLoop = () => {
      if (paused || disposed || rafId) return;
      last = 0;
      rafId = window.requestAnimationFrame(loop);
    };

    const stopLoop = () => {
      if (!rafId) return;
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    };

    const onVisibility = () => {
      paused = document.visibilityState === "hidden";
      if (paused) {
        stopLoop();
      } else {
        startLoop();
      }
    };

    const onMotionChange = (event: MediaQueryListEvent) => {
      if (event.matches) {
        paused = true;
        stopLoop();
        setShowLightVeil(false);
        ctx.clearRect(0, 0, width, height);
      } else {
        paused = document.visibilityState === "hidden";
        setShowLightVeil(!isDark);
        if (!paused) startLoop();
      }
    };

    const startSnow = () => {
      if (disposed) return;
      resize();
      window.addEventListener("resize", resize, { passive: true });
      startLoop();
    };

    document.addEventListener("visibilitychange", onVisibility);
    motionQuery.addEventListener("change", onMotionChange);

    if (document.documentElement.dataset.intro === "active") {
      bootTimeout = setTimeout(startSnow, 1150);
    } else if (typeof window.requestIdleCallback === "function") {
      bootIdleHandle = window.requestIdleCallback(startSnow, { timeout: 1000 });
    } else {
      bootTimeout = setTimeout(startSnow, 400);
    }

    return () => {
      disposed = true;
      if (bootTimeout) clearTimeout(bootTimeout);
      if (bootIdleHandle && typeof window.cancelIdleCallback === "function") {
        window.cancelIdleCallback(bootIdleHandle);
      }
      stopLoop();
      themeObserver.disconnect();
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVisibility);
      motionQuery.removeEventListener("change", onMotionChange);
    };
  }, [isExcluded, allowPile]);

  if (isExcluded) return null;

  return (
    <>
      <div
        aria-hidden="true"
        style={{
          position: "fixed",
          inset: 0,
          pointerEvents: "none",
          zIndex: 101,
          opacity: showLightVeil ? 1 : 0,
          transition: "opacity 260ms ease",
          background:
            "linear-gradient(180deg, rgba(14, 34, 38, 0.16) 0%, rgba(18, 42, 46, 0.1) 48%, rgba(14, 34, 38, 0.15) 100%)",
        }}
      />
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
          transform: "translateZ(0)",
          contain: "strict",
        }}
      />
    </>
  );
}
