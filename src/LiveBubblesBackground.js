import React, { useEffect, useRef } from "react";

/**
 * Renders live floating glass bubbles in the background blank spaces.
 * Bubbles sit behind all content (z-index: 1) and smoothly fade out around
 * bare text blocks so text stays completely clear and readable.
 */
function LiveBubblesBackground() {
  const canvasRef = useRef(null);
  const progressRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animationFrameId = null;
    let width = window.innerWidth;
    let height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    // Document-space bounding boxes of open text areas without solid card backgrounds
    let textZones = [];
    const cacheTextZones = () => {
      const scrollY = window.scrollY || document.documentElement.scrollTop;
      const elements = document.querySelectorAll(
        ".hero-text, .section-header, .about-narrative"
      );
      textZones = Array.from(elements).map((el) => {
        const rect = el.getBoundingClientRect();
        return {
          left: rect.left,
          right: rect.right,
          top: rect.top + scrollY,
          bottom: rect.bottom + scrollY
        };
      });
    };

    const resizeCanvas = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cacheTextZones();
    };

    const handleScroll = () => {
      if (!progressRef.current) return;
      const scrollTop = window.scrollY || document.documentElement.scrollTop;
      const docHeight =
        document.documentElement.scrollHeight - window.innerHeight;
      const progress = docHeight > 0 ? Math.min(scrollTop / docHeight, 1) : 0;
      progressRef.current.style.transform = `scaleX(${progress})`;
    };

    resizeCanvas();
    handleScroll();

    // Re-measure text zones once fonts/layout settle
    const settleTimer = window.setTimeout(cacheTextZones, 600);

    const palette = [
      "16, 185, 129", // emerald
      "6, 182, 212",  // cyan
      "99, 102, 241"  // indigo
    ];

    const bubbleCount = width < 768 ? 26 : 44;
    const createBubble = (randomY = true) => {
      const radius = 10 + Math.random() * 34;
      return {
        x: Math.random() * width,
        y: randomY ? Math.random() * height : height + radius * 2,
        radius,
        speedY: -(0.28 + Math.random() * 0.58),
        swayAmp: 0.18 + Math.random() * 0.45,
        swayAngle: Math.random() * Math.PI * 2,
        swaySpeed: 0.008 + Math.random() * 0.015,
        vx: 0,
        vy: 0,
        baseAlpha: 0.22 + Math.random() * 0.26,
        color: palette[Math.floor(Math.random() * palette.length)]
      };
    };

    const bubbles = Array.from({ length: bubbleCount }, () => createBubble(true));

    const mouse = { x: -9999, y: -9999 };
    const handleMouseMove = (e) => {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
    };
    const handleMouseLeave = () => {
      mouse.x = -9999;
      mouse.y = -9999;
    };

    // Returns 0 when inside a text zone, fading smoothly to 1 over `fadeMargin` px outside
    const getBlankSpaceVisibility = (bx, by, radius, scrollY) => {
      const fadeMargin = 50;
      let minVisibility = 1;

      for (let i = 0; i < textZones.length; i++) {
        const zone = textZones[i];
        const zTop = zone.top - scrollY;
        const zBottom = zone.bottom - scrollY;

        if (zBottom < -fadeMargin || zTop > height + fadeMargin) continue;

        const dx = Math.max(zone.left - bx, 0, bx - zone.right);
        const dy = Math.max(zTop - by, 0, by - zBottom);
        const dist = Math.hypot(dx, dy) - radius * 0.5;

        if (dist <= 0) return 0;
        if (dist < fadeMargin) {
          const factor = dist / fadeMargin;
          if (factor < minVisibility) minVisibility = factor;
        }
      }

      return minVisibility;
    };

    const drawBubble = (b, visibility) => {
      if (visibility <= 0.01) return;
      const alpha = b.baseAlpha * visibility;

      // Translucent glass sphere fill
      const grad = ctx.createRadialGradient(
        b.x - b.radius * 0.3,
        b.y - b.radius * 0.3,
        b.radius * 0.1,
        b.x,
        b.y,
        b.radius
      );
      grad.addColorStop(0, `rgba(${b.color}, ${alpha * 0.18})`);
      grad.addColorStop(0.7, `rgba(${b.color}, ${alpha * 0.32})`);
      grad.addColorStop(1, `rgba(${b.color}, ${alpha * 0.72})`);

      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();

      // Subtle glowing rim
      ctx.lineWidth = 1.1;
      ctx.strokeStyle = `rgba(${b.color}, ${alpha * 0.95})`;
      ctx.stroke();

      // Crisp specular bubble highlight
      ctx.beginPath();
      ctx.arc(
        b.x - b.radius * 0.34,
        b.y - b.radius * 0.34,
        Math.max(1.5, b.radius * 0.18),
        0,
        Math.PI * 2
      );
      ctx.fillStyle = `rgba(255, 255, 255, ${alpha * 0.85})`;
      ctx.fill();
    };

    const render = () => {
      ctx.clearRect(0, 0, width, height);
      const scrollY = window.scrollY || document.documentElement.scrollTop;

      for (let i = 0; i < bubbles.length; i++) {
        const b = bubbles[i];
        b.swayAngle += b.swaySpeed;

        // Gentle interactive push when cursor approaches
        const dx = b.x - mouse.x;
        const dy = b.y - mouse.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 0 && dist < 130) {
          const force = (1 - dist / 130) * 0.35;
          b.vx += (dx / dist) * force;
          b.vy += (dy / dist) * force;
        }

        b.vx *= 0.94;
        b.vy *= 0.94;

        b.x += Math.sin(b.swayAngle) * b.swayAmp + b.vx;
        b.y += b.speedY + b.vy;

        if (b.y + b.radius * 2 < 0) {
          bubbles[i] = createBubble(false);
          continue;
        }
        if (b.x - b.radius > width) {
          b.x = -b.radius;
        } else if (b.x + b.radius < 0) {
          b.x = width + b.radius;
        }

        const visibility = getBlankSpaceVisibility(b.x, b.y, b.radius, scrollY);
        drawBubble(b, visibility);
      }

      animationFrameId = window.requestAnimationFrame(render);
    };

    if (prefersReducedMotion) {
      // Render one calm static frame in blank spaces
      const scrollY = window.scrollY || document.documentElement.scrollTop;
      bubbles.forEach((b) => {
        const visibility = getBlankSpaceVisibility(b.x, b.y, b.radius, scrollY);
        drawBubble(b, visibility);
      });
    } else {
      animationFrameId = window.requestAnimationFrame(render);
    }

    window.addEventListener("resize", resizeCanvas);
    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("mousemove", handleMouseMove, { passive: true });
    window.addEventListener("mouseleave", handleMouseLeave);

    return () => {
      if (animationFrameId) window.cancelAnimationFrame(animationFrameId);
      window.clearTimeout(settleTimer);
      window.removeEventListener("resize", resizeCanvas);
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseleave", handleMouseLeave);
    };
  }, []);

  return (
    <>
      <div ref={progressRef} className="scroll-progress-bar" aria-hidden="true" />
      <div className="ambient-dot-grid" aria-hidden="true" />
      <canvas ref={canvasRef} className="live-bubbles-canvas" aria-hidden="true" />
    </>
  );
}

export default LiveBubblesBackground;
