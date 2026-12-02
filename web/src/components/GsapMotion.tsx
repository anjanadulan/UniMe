"use client";

import { useEffect } from "react";
import Lenis from "lenis";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ScrollToPlugin } from "gsap/ScrollToPlugin";

gsap.registerPlugin(ScrollTrigger, ScrollToPlugin);

const DECODE_GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/·";

export default function GsapMotion() {
  useEffect(() => {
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
        let lenis: Lenis | null = null;
        if (finePointer) {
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

        const onAnchorClick = (e: MouseEvent) => {
          const anchor = (e.target as HTMLElement | null)?.closest<HTMLAnchorElement>('a[href^="#"]');
          if (!anchor) return;
          const href = anchor.getAttribute("href");
          if (!href || href === "#") return;
          const target = document.querySelector<HTMLElement>(href);
          if (!target) return;

          e.preventDefault();
          const navH = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--nav")) || 72;
          const offset = target.classList.contains("category-row") ? -(navH + 24) : 0;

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

        const navLinks = gsap.utils.toArray<HTMLAnchorElement>('.site-header__links a[href^="#"]');
        const statusLink = document.querySelector<HTMLAnchorElement>(".site-header__status");
        const setActiveNav = (id: string | null) => {
          navLinks.forEach((a) => {
            a.classList.toggle("is-active", !!id && a.getAttribute("href") === `#${id}`);
          });
          statusLink?.classList.toggle("is-active", id === "status");
        };

        const spyTargets = gsap.utils.toArray<HTMLElement>(".category-row[id], #status");
        spyTargets.forEach((el) => {
          ScrollTrigger.create({
            trigger: el,
            start: "top 46%",
            end: "bottom 46%",
            onEnter: () => setActiveNav(el.id),
            onEnterBack: () => setActiveNav(el.id),
          });
        });
        ScrollTrigger.create({
          trigger: ".hero",
          start: "top top",
          end: "bottom 45%",
          onEnter: () => setActiveNav(null),
          onEnterBack: () => setActiveNav(null),
        });

        // 4. Hero entrance timeline (masked line wipe + blueprint draw-in + telemetry decode + 3D stack)
        const tracePaths = gsap.utils.toArray<SVGPathElement>(".bp-trace");
        tracePaths.forEach((path) => {
          const len = path.getTotalLength();
          gsap.set(path, { strokeDasharray: len, strokeDashoffset: len });
        });

        const decodeEls = gsap.utils.toArray<SVGTextElement>("[data-decode]");
        const decodeTweens: gsap.core.Tween[] = [];
        const runDecode = () => {
          decodeEls.forEach((el, idx) => {
            const final = el.dataset.decode || el.textContent || "";
            const obj = { p: 0 };
            decodeTweens.push(
              gsap.to(obj, {
                p: 1,
                duration: 0.65,
                delay: idx * 0.12,
                ease: "power2.out",
                onUpdate: () => {
                  const locked = Math.floor(obj.p * final.length);
                  let out = "";
                  for (let i = 0; i < final.length; i++) {
                    if (final[i] === " " || i < locked) out += final[i];
                    else out += DECODE_GLYPHS[(i * 7 + Math.floor(obj.p * 24)) % DECODE_GLYPHS.length];
                  }
                  el.textContent = out;
                },
                onComplete: () => {
                  el.textContent = final;
                },
              })
            );
          });
        };

        const heroTl = gsap.timeline({ defaults: { ease: "power4.out" } });

        heroTl
          .from(".hero-eyebrow", {
            y: 14,
            opacity: 0,
            duration: 0.55,
            ease: "power3.out",
          })
          .from(
            ".hero-copy-block .line-inner",
            {
              yPercent: 112,
              duration: 0.92,
              stagger: 0.1,
            },
            0.06
          )
          .from(
            ".hero-copy-block .hero__lead, .hero-copy-block .btn-row, .hero-copy-block .development-note",
            {
              y: 22,
              opacity: 0,
              duration: 0.72,
              stagger: 0.08,
              ease: "power3.out",
            },
            "-=0.58"
          )
          .fromTo(
            ".hero-blueprint",
            {
              opacity: 0,
              scale: 0.96,
            },
            {
              opacity: 1,
              scale: 1,
              duration: 0.75,
              ease: "power2.out",
              onStart: runDecode,
            },
            0.08
          )
          .to(
            tracePaths,
            {
              strokeDashoffset: 0,
              duration: 0.85,
              stagger: 0.1,
              ease: "power2.out",
            },
            0.18
          )
          .from(
            ".bp-node",
            {
              scale: 0,
              transformOrigin: "center center",
              duration: 0.45,
              stagger: 0.05,
              ease: "back.out(2.2)",
            },
            0.35
          )
          .from(
            ".iso-card__float",
            {
              y: 34,
              opacity: 0,
              scale: 0.92,
              duration: 0.82,
              stagger: 0.09,
              ease: "back.out(1.25)",
              onComplete: () => {
                if (!desktop) return;
                const floats = gsap.utils.toArray<HTMLElement>(".iso-card__float");
                const durations = [3.3, 3.8, 3.1, 3.6];
                floats.forEach((el, idx) => {
                  gsap.to(el, {
                    y: -7,
                    duration: durations[idx % durations.length],
                    repeat: -1,
                    yoyo: true,
                    ease: "sine.inOut",
                    delay: idx * 0.35,
                  });
                });
              },
            },
            0.22
          )
          .from(
            ".hero__facts",
            {
              "--facts-line": 0,
              duration: 0.8,
              ease: "power3.out",
            },
            0.38
          )
          .from(
            ".hero__facts > div",
            {
              y: 16,
              opacity: 0,
              duration: 0.55,
              stagger: 0.06,
              ease: "power2.out",
            },
            0.44
          );

        cleanups.push(() => decodeTweens.forEach((t) => t.kill()));

        // 5. Scroll-driven Hero multi-plane parallax (no overlapping opacity/scale with entrance timeline)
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
          .fromTo(".hero-blueprint", { y: 0 }, { y: 18, ease: "none" }, 0);

        // 6. Interactive 3D cursor tilt via direct GPU transform (zero CSS var style recalcs)
        const stage = document.querySelector<HTMLElement>(".hero-stage-3d");
        const rig = document.querySelector<HTMLElement>(".iso-rig");
        const heroSection = document.querySelector<HTMLElement>(".hero");
        if (finePointer && stage && rig && heroSection) {
          gsap.set(rig, { rotationX: 13, rotationY: -16, rotationZ: 1.2, force3D: true });
          const setRotX = gsap.quickTo(rig, "rotationX", { duration: 0.5, ease: "power3.out" });
          const setRotY = gsap.quickTo(rig, "rotationY", { duration: 0.5, ease: "power3.out" });

          const onMove = (e: PointerEvent) => {
            if (e.pointerType === "touch") return;
            const r = stage.getBoundingClientRect();
            const nx = Math.max(-1, Math.min(1, ((e.clientX - r.left) / Math.max(1, r.width)) * 2 - 1));
            const ny = Math.max(-1, Math.min(1, ((e.clientY - r.top) / Math.max(1, r.height)) * 2 - 1));
            setRotY(-16 + nx * 8);
            setRotX(13 - ny * 6);
          };
          const onLeave = () => {
            setRotX(13);
            setRotY(-16);
          };

          heroSection.addEventListener("pointermove", onMove, { passive: true });
          heroSection.addEventListener("pointerleave", onLeave);
          cleanups.push(() => {
            heroSection.removeEventListener("pointermove", onMove);
            heroSection.removeEventListener("pointerleave", onLeave);
          });
        }

        // 7. Launch plan (#launch-plan): razor-sharp clip-path heading wipe + per-row 3D tilt-in
        const planEl = document.querySelector<HTMLElement>("#launch-plan");
        if (planEl) {
          const planHeadTl = gsap.timeline({ paused: true, defaults: { ease: "power4.out" } });
          planHeadTl
            .from(".plan-eyebrow", {
              y: 14,
              opacity: 0,
              duration: 0.55,
              ease: "power3.out",
            })
            .fromTo(
              "#plan-h",
              { clipPath: "inset(0% 0% 100% 0%)", y: 42 },
              { clipPath: "inset(0% 0% 0% 0%)", y: 0, duration: 0.9, clearProps: "clipPath" },
              0.06
            )
            .from(
              "#launch-plan .plan-intro",
              { y: 22, opacity: 0, duration: 0.68, ease: "power3.out" },
              "-=0.55"
            );

          ScrollTrigger.create({
            trigger: planEl,
            start: "top 84%",
            onEnter: () => planHeadTl.play(),
          });
          ScrollTrigger.create({
            trigger: planEl,
            start: "top bottom",
            onLeaveBack: () => planHeadTl.pause(0),
          });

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
                    y: 18,
                    opacity: 0,
                    "--line-scale": 0,
                    duration: 0.55,
                  }
            );

            ScrollTrigger.create({
              trigger: row,
              start: "top 96%",
              onEnter: () => rowTl.play(),
            });
            ScrollTrigger.create({
              trigger: row,
              start: "top bottom",
              onLeaveBack: () => rowTl.pause(0),
            });
          });

          const planBtn = document.querySelector<HTMLElement>("#launch-plan .btn-row");
          if (planBtn) {
            const btnTl = gsap.timeline({ paused: true });
            btnTl.from(planBtn, { y: 20, opacity: 0, duration: 0.62, ease: "power3.out" });
            ScrollTrigger.create({
              trigger: planBtn,
              start: "top 96%",
              onEnter: () => btnTl.play(),
            });
            ScrollTrigger.create({
              trigger: planBtn,
              start: "top bottom",
              onLeaveBack: () => btnTl.pause(0),
            });
          }
        }

        // 8. Sage Footer (#status): GPU-only scale reveal (desktop) + crisp interior cascade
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
            .from(".status-eyebrow", {
              y: 14,
              opacity: 0,
              duration: 0.45,
            })
            .fromTo(
              "#status-h",
              { clipPath: "inset(0% 0% 100% 0%)", y: 36 },
              { clipPath: "inset(0% 0% 0% 0%)", y: 0, duration: 0.75, ease: "power4.out", clearProps: "clipPath" },
              0.05
            )
            .from("#status .section-head > p:not(.eyebrow)", { y: 20, opacity: 0, duration: 0.55 }, 0.22)
            .from("#status .status-questions > div", { y: 22, opacity: 0, duration: 0.55, stagger: 0.08 }, 0.34)
            .from("#status .closing__action", { y: 18, opacity: 0, duration: 0.55 }, 0.48);

          ScrollTrigger.create({
            trigger: statusEl,
            start: "top 86%",
            onEnter: () => statusTl.play(),
          });
          ScrollTrigger.create({
            trigger: statusEl,
            start: "top bottom",
            onLeaveBack: () => statusTl.pause(0),
          });

          // Independent instant trigger for Mobbin-style footer directory & legal bar
          const linksEl = statusEl.querySelector<HTMLElement>(".closing__links");
          if (linksEl) {
            const linksTl = gsap.timeline({ paused: true, defaults: { ease: "power3.out" } });
            linksTl
              .from("#status .footer-brand, #status .footer-col", {
                y: 22,
                opacity: 0,
                duration: 0.6,
                stagger: 0.07,
              })
              .from(
                "#status .footer__legal",
                {
                  y: 12,
                  opacity: 0,
                  "--legal-line": 0,
                  duration: 0.5,
                },
                0.24
              );

            ScrollTrigger.create({
              trigger: linksEl,
              start: "top 95%",
              onEnter: () => linksTl.play(),
            });
            ScrollTrigger.create({
              trigger: linksEl,
              start: "top bottom",
              onLeaveBack: () => linksTl.pause(0),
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

            const onMove = (e: PointerEvent) => {
              if (e.pointerType === "touch") return;
              const r = btn.getBoundingClientRect();
              const dx = ((e.clientX - r.left) / Math.max(1, r.width) - 0.5) * 12;
              const dy = ((e.clientY - r.top) / Math.max(1, r.height) - 0.5) * 8;
              xTo(dx);
              yTo(dy);
            };
            const onLeave = () => {
              gsap.to(btn, { x: 0, y: 0, duration: 0.6, ease: "elastic.out(1, 0.55)" });
            };

            btn.addEventListener("pointermove", onMove, { passive: true });
            btn.addEventListener("pointerleave", onLeave);
            cleanups.push(() => {
              btn.removeEventListener("pointermove", onMove);
              btn.removeEventListener("pointerleave", onLeave);
            });
          });
        }

        // Pulse target if landed directly on a service hash
        if (window.location.hash) {
          const hashTarget = document.querySelector<HTMLElement>(window.location.hash);
          if (hashTarget) pulseRow(hashTarget);
        }

        document.fonts?.ready.then(() => ScrollTrigger.refresh());
      }
    );

    return () => {
      cleanups.forEach((fn) => fn());
      mm.revert();
    };
  }, []);

  return null;
}
