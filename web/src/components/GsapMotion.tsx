"use client";

import { useEffect } from "react";
import type LenisType from "lenis";

export default function GsapMotion() {
  useEffect(() => {
    const heroNode = document.querySelector<HTMLElement>(".hero");
    let heroObserver: IntersectionObserver | null = null;
    if (heroNode && typeof IntersectionObserver !== "undefined") {
      heroObserver = new IntersectionObserver(
        ([entry]) => {
          heroNode.classList.toggle("is-offscreen", !entry.isIntersecting);
        },
        { threshold: 0 }
      );
      heroObserver.observe(heroNode);
    }

    if (!window.matchMedia("(prefers-reduced-motion: no-preference)").matches) {
      return () => {
        heroObserver?.disconnect();
      };
    }

    let cancelled = false;
    let revertFn: (() => void) | null = null;
    let idleHandle = 0;
    let timeoutHandle: ReturnType<typeof globalThis.setTimeout> | null = null;

    const init = async () => {
      if (cancelled) return;
      const isFinePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
      const [{ default: gsap }, { ScrollTrigger }, { ScrollToPlugin }, lenisModule] = await Promise.all([
        import("gsap"),
        import("gsap/ScrollTrigger"),
        import("gsap/ScrollToPlugin"),
        isFinePointer ? import("lenis") : Promise.resolve(null),
      ]);

      if (cancelled) return;

      gsap.registerPlugin(ScrollTrigger, ScrollToPlugin);
      gsap.ticker.fps(60);
      const cleanups: Array<() => void> = [];
      const mm = gsap.matchMedia();

      mm.add(
        {
          motion: "(prefers-reduced-motion: no-preference)",
          finePointer: "(hover: hover) and (pointer: fine)",
          desktop: "(min-width: 640px)",
        },
        (context) => {
          const { motion, finePointer, desktop } = context.conditions ?? {};
          if (!motion) return;

          // 1. Lenis inertial smooth scroll on desktop (native touch scroll preserved on mobile)
          let lenis: LenisType | null = null;
          if (finePointer && lenisModule) {
            const Lenis = lenisModule.default;
            lenis = new Lenis({
              duration: 1.05,
              easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
              smoothWheel: true,
              touchMultiplier: 1,
            });
            document.documentElement.classList.add("lenis-active");
            lenis.on("scroll", ScrollTrigger.update);

            const tickLenis = (time: number) => {
              lenis?.raf(time * 1000);
            };
            gsap.ticker.add(tickLenis);
            gsap.ticker.lagSmoothing(0);

            cleanups.push(() => {
              gsap.ticker.remove(tickLenis);
            lenis?.destroy();
            lenis = null;
            document.documentElement.classList.remove("lenis-active");
          });
        }

        // 2. Smooth anchor scrolling (Lenis or GSAP ScrollToPlugin) + target row pulse
        const pulseRow = (target: HTMLElement) => {
          if (!target.classList.contains("category-row")) return;
          gsap.fromTo(
            target,
            { backgroundColor: "rgba(16, 185, 129, 0.14)" },
            {
              backgroundColor: "rgba(16, 185, 129, 0)",
              duration: 1.35,
              delay: 0.45,
              ease: "power2.out",
              clearProps: "backgroundColor",
            }
          );
        };

        const navLinks = gsap.utils.toArray<HTMLAnchorElement>('.site-header__links a[href^="#"]');
        let lockSpyUntil = 0;
        const setActiveNav = (id: string | null, force = false) => {
          if (!force && Date.now() < lockSpyUntil) return;
          navLinks.forEach((a) => {
            const active = Boolean(id) && a.getAttribute("href") === `#${id}`;
            a.classList.toggle("is-active", active);
            if (active) a.setAttribute("aria-current", "location");
            else a.removeAttribute("aria-current");
          });
        };

        const getNavHeight = () =>
          parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--nav")) || 72;

        const onAnchorClick = (e: MouseEvent) => {
          const anchor = (e.target as HTMLElement | null)?.closest<HTMLAnchorElement>('a[href^="#"]');
          if (!anchor) return;
          const href = anchor.getAttribute("href");
          if (!href || href === "#") return;
          const target = document.querySelector<HTMLElement>(href);
          if (!target) return;

          e.preventDefault();
          const navH = getNavHeight();
          const offset =
            target.id === "top"
              ? 0
              : target.classList.contains("category-row")
                ? -(navH + 20)
                : -navH;

          lockSpyUntil = Date.now() + 1150;
          setActiveNav(target.id === "top" ? null : target.id, true);

          if (lenis) {
            lenis.scrollTo(target, { offset, duration: 1.05 });
          } else {
            gsap.to(window, {
              scrollTo: { y: target, offsetY: -offset },
              duration: 0.85,
              ease: "power3.inOut",
            });
          }

          if (window.location.hash !== href) {
            history.replaceState(null, "", href);
          }
          pulseRow(target);
        };
        document.addEventListener("click", onAnchorClick);
        cleanups.push(() => document.removeEventListener("click", onAnchorClick));

        // 3. Header progress hairline + frosted elevation + live scroll-spy
        const bar = document.querySelector<HTMLElement>(".scroll-progress__bar");
        const header = document.querySelector<HTMLElement>(".site-header");

        if (bar) {
          gsap.fromTo(
            bar,
            { scaleX: 0 },
            {
              scaleX: 1,
              ease: "none",
              scrollTrigger: {
                trigger: document.documentElement,
                start: "top top",
                end: "bottom bottom",
                scrub: 0.12,
              },
            }
          );
        }

        if (header) {
          ScrollTrigger.create({
            start: 24,
            onEnter: () => header.classList.add("is-scrolled"),
            onLeaveBack: () => header.classList.remove("is-scrolled"),
          });
        }

        // Align spy activation line right below the sticky header (+36px),
        // matching onAnchorClick's -(navH + 20) scroll landing position.
        const spyLinePx = () => Math.round(getNavHeight() + 36);
        const spyTargets = gsap.utils.toArray<HTMLElement>(".category-row[id], #status");
        spyTargets.forEach((el, idx) => {
          ScrollTrigger.create({
            trigger: el,
            start: () => `top ${spyLinePx()}px`,
            end: () => `bottom ${spyLinePx()}px`,
            onEnter: () => setActiveNav(el.id),
            onEnterBack: () => setActiveNav(el.id),
            onLeaveBack: idx === 0 ? () => setActiveNav(null) : undefined,
          });
        });
        ScrollTrigger.create({
          trigger: ".hero",
          start: "top top",
          end: () => `bottom ${spyLinePx()}px`,
          onEnter: () => setActiveNav(null),
          onEnterBack: () => setActiveNav(null),
        });

        // 4. Scroll-driven Hero multi-plane parallax (hero entrance runs via CSS at 0ms; desktop only)
        if (desktop) {
          const heroParallaxTl = gsap.timeline({
            scrollTrigger: {
              trigger: ".hero",
              start: "top top",
              end: "bottom top",
              scrub: 0.45,
            },
          });
          heroParallaxTl
            .fromTo(".hero-copy-block", { y: 0, opacity: 1 }, { y: -48, opacity: 0.28, ease: "none" }, 0)
            .fromTo(".hero-stage-3d", { y: 0 }, { y: -28, ease: "none" }, 0)
            .fromTo([".hero-blueprint", ".hero-blueprint-pulses"], { y: 0 }, { y: 18, ease: "none" }, 0);
        }

        // 6. Interactive 3D cursor tilt via direct GPU transform (zero CSS var style recalcs)
        const stage = document.querySelector<HTMLElement>(".hero-stage-3d");
        const rig = document.querySelector<HTMLElement>(".iso-rig");
        const heroSection = document.querySelector<HTMLElement>(".hero");
        if (finePointer && stage && rig && heroSection) {
          gsap.set(rig, { rotationX: 13, rotationY: -16, rotationZ: 1.2, force3D: true });
          const setRotX = gsap.quickTo(rig, "rotationX", { duration: 0.5, ease: "power3.out" });
          const setRotY = gsap.quickTo(rig, "rotationY", { duration: 0.5, ease: "power3.out" });

          let stageRect: DOMRect | null = null;
          const invalidateStageRect = () => {
            stageRect = null;
          };
          const onStageEnter = () => {
            stageRect = stage.getBoundingClientRect();
          };

          const onMove = (e: PointerEvent) => {
            if (e.pointerType === "touch") return;
            const r = stageRect ?? (stageRect = stage.getBoundingClientRect());
            const nx = Math.max(-1, Math.min(1, ((e.clientX - r.left) / Math.max(1, r.width)) * 2 - 1));
            const ny = Math.max(-1, Math.min(1, ((e.clientY - r.top) / Math.max(1, r.height)) * 2 - 1));
            setRotY(-16 + nx * 8);
            setRotX(13 - ny * 6);
          };
          const onLeave = () => {
            stageRect = null;
            setRotX(13);
            setRotY(-16);
          };

          heroSection.addEventListener("pointerenter", onStageEnter, { passive: true });
          heroSection.addEventListener("pointermove", onMove, { passive: true });
          heroSection.addEventListener("pointerleave", onLeave);
          window.addEventListener("resize", invalidateStageRect, { passive: true });
          window.addEventListener("scroll", invalidateStageRect, { passive: true });
          cleanups.push(() => {
            heroSection.removeEventListener("pointerenter", onStageEnter);
            heroSection.removeEventListener("pointermove", onMove);
            heroSection.removeEventListener("pointerleave", onLeave);
            window.removeEventListener("resize", invalidateStageRect);
            window.removeEventListener("scroll", invalidateStageRect);
          });
        }

        // 7. Launch plan (#launch-plan): razor-sharp clip-path heading wipe + per-row tilt-in
        const planEl = document.querySelector<HTMLElement>("#launch-plan");
        if (planEl) {
          const planHeadTl = gsap.timeline({ paused: true, defaults: { ease: "power4.out" } });
          planHeadTl
            .fromTo(
              "#plan-h",
              { clipPath: "inset(0% 0% 100% 0%)", y: 36 },
              { clipPath: "inset(0% 0% 0% 0%)", y: 0, duration: 0.8, clearProps: "clipPath" },
              0
            )
            .from(
              "#launch-plan .plan-intro",
              { y: 18, opacity: 0, duration: 0.6, ease: "power3.out" },
              0.14
            );

          ScrollTrigger.create({
            trigger: planEl,
            start: "top 92%",
            once: !desktop,
            onEnter: () => planHeadTl.play(),
          });
          if (desktop) {
            ScrollTrigger.create({
              trigger: planEl,
              start: "top bottom",
              onLeaveBack: () => planHeadTl.pause(0),
            });
          }

          const rows = gsap.utils.toArray<HTMLElement>("#launch-plan .category-row");
          rows.forEach((row) => {
            const rowTl = gsap.timeline({ paused: true, defaults: { ease: "power3.out" } });
            rowTl.from(
              row,
              desktop
                ? {
                    y: 26,
                    opacity: 0,
                    rotateX: -8,
                    transformPerspective: 800,
                    transformOrigin: "center top",
                    "--line-scale": 0,
                    duration: 0.72,
                    clearProps: "transformPerspective,transformOrigin",
                  }
                : {
                    y: 16,
                    opacity: 0,
                    "--line-scale": 0,
                    duration: 0.45,
                  }
            );

            ScrollTrigger.create({
              trigger: row,
              start: "top 98%",
              once: !desktop,
              onEnter: () => rowTl.play(),
            });
            if (desktop) {
              ScrollTrigger.create({
                trigger: row,
                start: "top bottom",
                onLeaveBack: () => rowTl.pause(0),
              });
            }
          });

          const planBtn = document.querySelector<HTMLElement>("#launch-plan .btn-row");
          if (planBtn) {
            const btnTl = gsap.timeline({ paused: true });
            btnTl.from(planBtn, { y: 18, opacity: 0, duration: 0.5, ease: "power3.out" });
            ScrollTrigger.create({
              trigger: planBtn,
              start: "top 98%",
              once: !desktop,
              onEnter: () => btnTl.play(),
            });
            if (desktop) {
              ScrollTrigger.create({
                trigger: planBtn,
                start: "top bottom",
                onLeaveBack: () => btnTl.pause(0),
              });
            }
          }
        }

        // 8. Two-tone Footer (#status): GPU-only scale reveal (desktop) + snappy interior cascade
        const statusEl = document.querySelector<HTMLElement>("#status");
        if (statusEl) {
          if (desktop) {
            gsap.fromTo(
              statusEl,
              { scale: 0.975 },
              {
                scale: 1,
                ease: "none",
                force3D: true,
                scrollTrigger: {
                  trigger: statusEl,
                  start: "top 96%",
                  end: "top 35%",
                  scrub: 0.3,
                },
              }
            );
          }

          const statusTl = gsap.timeline({ paused: true, defaults: { ease: "power3.out" } });
          statusTl
            .fromTo(
              "#status-h",
              { clipPath: "inset(0% 0% 100% 0%)", y: 28 },
              { clipPath: "inset(0% 0% 0% 0%)", y: 0, duration: 0.6, ease: "power4.out", clearProps: "clipPath" },
              0
            )
            .from("#status .section-head > p:not(.eyebrow)", { y: 16, opacity: 0, duration: 0.45 }, 0.08)
            .from("#status .status-questions > div", { y: 16, opacity: 0, duration: 0.45, stagger: 0.06 }, 0.14)
            .from("#status .closing__action", { y: 14, opacity: 0, duration: 0.45 }, 0.2);

          ScrollTrigger.create({
            trigger: statusEl,
            start: "top 94%",
            once: !desktop,
            onEnter: () => statusTl.play(),
          });
          if (desktop) {
            ScrollTrigger.create({
              trigger: statusEl,
              start: "top bottom",
              onLeaveBack: () => statusTl.pause(0),
            });
          }

          // Independent instant trigger for Mobbin-style footer directory & legal bar
          const linksEl = statusEl.querySelector<HTMLElement>(".closing__links");
          if (linksEl) {
            const linksTl = gsap.timeline({ paused: true, defaults: { ease: "power3.out" } });
            linksTl
              .from("#status .footer-brand, #status .footer-col", {
                y: 18,
                opacity: 0,
                duration: 0.5,
                stagger: 0.05,
              })
              .from(
                "#status .footer__legal",
                {
                  y: 10,
                  opacity: 0,
                  "--legal-line": 0,
                  duration: 0.45,
                },
                0.16
              );

            ScrollTrigger.create({
              trigger: linksEl,
              start: "top 98%",
              once: true,
              onEnter: () => linksTl.play(),
            });
          }

          // Subtle scroll-linked rise on oversized Mobbin-style bottom wordmark
          const wordmark = statusEl.querySelector<HTMLElement>(".footer-wordmark__text");
          if (wordmark) {
            gsap.fromTo(
              wordmark,
              { yPercent: 28 },
              {
                yPercent: 0,
                ease: "none",
                force3D: true,
                scrollTrigger: {
                  trigger: ".footer-wordmark",
                  start: "top bottom",
                  end: "bottom bottom",
                  scrub: 0.4,
                },
              }
            );
          }
        }

        // 9. Magnetic pull on primary CTAs (desktop fine pointers)
        if (finePointer) {
          const primaryBtns = gsap.utils.toArray<HTMLElement>(".btn--primary");
          primaryBtns.forEach((btn) => {
            const xTo = gsap.quickTo(btn, "x", { duration: 0.45, ease: "power3.out" });
            const yTo = gsap.quickTo(btn, "y", { duration: 0.45, ease: "power3.out" });
            let btnRect: DOMRect | null = null;
            const invalidateBtnRect = () => {
              btnRect = null;
            };
            const onEnter = () => {
              btnRect = btn.getBoundingClientRect();
            };

            const onMove = (e: PointerEvent) => {
              if (e.pointerType === "touch") return;
              const r = btnRect ?? (btnRect = btn.getBoundingClientRect());
              const dx = ((e.clientX - r.left) / Math.max(1, r.width) - 0.5) * 12;
              const dy = ((e.clientY - r.top) / Math.max(1, r.height) - 0.5) * 8;
              xTo(dx);
              yTo(dy);
            };
            const onLeave = () => {
              btnRect = null;
              gsap.to(btn, { x: 0, y: 0, duration: 0.6, ease: "elastic.out(1, 0.55)" });
            };

            btn.addEventListener("pointerenter", onEnter, { passive: true });
            btn.addEventListener("pointermove", onMove, { passive: true });
            btn.addEventListener("pointerleave", onLeave);
            window.addEventListener("resize", invalidateBtnRect, { passive: true });
            cleanups.push(() => {
              btn.removeEventListener("pointerenter", onEnter);
              btn.removeEventListener("pointermove", onMove);
              btn.removeEventListener("pointerleave", onLeave);
              window.removeEventListener("resize", invalidateBtnRect);
            });
          });
        }

        // Pulse target & highlight active nav if landed directly on a service hash
        if (window.location.hash) {
          const hashTarget = document.querySelector<HTMLElement>(window.location.hash);
          if (hashTarget) {
            if (hashTarget.id && hashTarget.id !== "top") {
              setActiveNav(hashTarget.id, true);
            }
            pulseRow(hashTarget);
          }
        }

          document.fonts?.ready.then(() => ScrollTrigger.refresh());
        }
      );

      revertFn = () => {
        cleanups.forEach((fn) => fn());
        mm.revert();
      };
    };

    const isFinePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    let triggered = false;
    const startMotion = () => {
      if (triggered || cancelled) return;
      triggered = true;
      window.removeEventListener("scroll", startMotion);
      window.removeEventListener("pointerdown", startMotion);
      window.removeEventListener("touchstart", startMotion);
      void init();
    };

    if (!isFinePointer) {
      // On mobile/touch devices, defer GSAP completely until the user scrolls or interacts
      // so initial paint, LCP, and TBT are never impacted by animation scripts.
      window.addEventListener("scroll", startMotion, { passive: true, once: true });
      window.addEventListener("pointerdown", startMotion, { passive: true, once: true });
      window.addEventListener("touchstart", startMotion, { passive: true, once: true });
    } else if (typeof window.requestIdleCallback === "function") {
      idleHandle = window.requestIdleCallback(() => {
        startMotion();
      }, { timeout: 1800 });
    } else {
      timeoutHandle = globalThis.setTimeout(() => {
        startMotion();
      }, 600);
    }

    return () => {
      cancelled = true;
      heroObserver?.disconnect();
      window.removeEventListener("scroll", startMotion);
      window.removeEventListener("pointerdown", startMotion);
      window.removeEventListener("touchstart", startMotion);
      if (idleHandle && typeof window.cancelIdleCallback === "function") {
        window.cancelIdleCallback(idleHandle);
      }
      if (timeoutHandle) {
        globalThis.clearTimeout(timeoutHandle);
      }
      revertFn?.();
    };
  }, []);

  return null;
}
