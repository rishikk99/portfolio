"use client";

import { useEffect, useRef } from "react";

/*
 * Physics ported from two MIT-licensed snow effects (see THIRD_PARTY_NOTICES.md):
 * - WPF UI's SnowflakeEffect: the falling drift, and the push away from the cursor.
 * - OverloadedTech's snow.ts: snow that piles up and rolls off steep spots, the
 *   cursor sweeping it away, and its speed carrying into the flakes.
 * Both count in 60 fps frames, so the simulation always runs at 60 steps a second.
 */
const IDLE_MS = 10_000;
const MELT_STEPS = 10 * 60; // starts as soon as someone's back; no longer than IDLE_MS
const STEP_MS = 1000 / 60;
const TOUCH = 16; // how close the cursor gets before it hits snow, in px
const PUSH_RANGE = 150;
const MAX_FLING = 14; // px per step
const FADE_STEPS = 50;
const GRAIN = 0.5; // height one grain adds to a pile, in px
const STICKS = 1.5; // depth that stays put even on a thin letter like l

type Flake = {
  x: number;
  y: number;
  lastX: number;
  lastY: number;
  vx: number;
  vy: number;
  r: number;
  speed: number;
  alpha: number;
  sway: number;
  swaySize: number;
  /** Lands on the first word below this height, so the whole page gets covered. */
  landsBelow: number;
  /** Steps left before a flung flake is gone; 0 while it's just falling. */
  fading: number;
};

/** The snow on one word. */
type Pile = {
  x: number;
  /** Top of the letters in each 1px column. */
  tops: number[];
  highest: number;
  lowest: number;
  heights: Float32Array;
  most: number;
};

const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));

function newFlake(w: number, h: number, y: number): Flake {
  const x = Math.random() * w;
  const speed = 0.6 + Math.random();
  return {
    x,
    y,
    lastX: x,
    lastY: y,
    vx: 0,
    vy: speed,
    r: 1 + Math.random() * 1.5,
    speed,
    alpha: 0.45 + Math.random() * 0.5,
    sway: Math.random() * Math.PI * 2,
    swaySize: Math.random() / 30,
    landsBelow: Math.random() * h,
    fading: 0,
  };
}

/** Every word on screen, with the outline of its letters for snow to land on. */
function findWords(root: Element, w: number, h: number): Pile[] {
  const scratch = document.createElement("canvas");
  const ctx = scratch.getContext("2d", { willReadFrequently: true });
  if (!ctx) return [];
  const piles: Pile[] = [];
  const range = document.createRange();
  const nodes = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (nodes.nextNode()) {
    const node = nodes.currentNode as Text;
    const style = getComputedStyle(node.parentElement!);
    const size = parseFloat(style.fontSize);
    const font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    for (const word of node.data.matchAll(/\S+/g)) {
      range.setStart(node, word.index);
      range.setEnd(node, word.index + word[0].length);
      const rects = range.getClientRects();
      if (rects.length !== 1) continue;
      const box = rects[0];
      if (!box.width || box.bottom < 0 || box.top > h || box.right < 0 || box.left > w) continue;

      const wide = Math.ceil(box.width);
      const tall = Math.ceil(box.height);
      scratch.width = wide; // resizing also clears it
      scratch.height = tall;
      ctx.font = font;
      if (style.letterSpacing !== "normal") ctx.letterSpacing = style.letterSpacing;
      const m = ctx.measureText("x");
      const baseline = (box.height - m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2 + m.fontBoundingBoxAscent;
      // Snow bridges the dips between and inside letters at about this height.
      const bridge = Math.round(baseline - m.actualBoundingBoxAscent);
      ctx.fillText(word[0], 0, baseline);
      const ink = ctx.getImageData(0, 0, wide, tall).data;

      const tops: number[] = [];
      let first = -1;
      let last = -1;
      for (let x = 0; x < wide; x++) {
        let y = 0;
        while (y < bridge && ink[(y * wide + x) * 4 + 3] < 110) y++;
        tops.push(box.top + y - 1); // resting on the letter, not over it
        if (y < bridge) {
          if (first < 0) first = x;
          last = x;
        }
      }
      if (last - first < 3) continue; // punctuation
      const used = tops.slice(first, last + 1);
      piles.push({
        x: box.left + first,
        tops: used,
        highest: Math.min(...used),
        lowest: Math.max(...used),
        heights: new Float32Array(used.length),
        most: clamp(size * 0.3, 3, 9),
      });
    }
  }
  return piles;
}

/** One flake's worth of grains, each rolling down until the pile isn't steep. */
function land(p: Pile, at: number, grains: number) {
  const { heights, tops } = p;
  const surface = (i: number) => (i < 0 || i >= tops.length ? Infinity : tops[i] - heights[i]);
  for (let g = 0; g < grains; g++) {
    let i = clamp(Math.floor(at + (Math.random() - 0.5) * 10), 0, heights.length - 1);
    let off = false;
    for (let n = 0; n < 12 && heights[i] >= GRAIN; n++) {
      const side = Math.random() < 0.5 ? -1 : 1;
      const lower = [side, -side].find((s) =>
        heights[i] < STICKS ? (heights[i + s] ?? 0) < heights[i] : surface(i + s) > surface(i),
      );
      if (!lower) break;
      i += lower;
      off = i < 0 || i >= heights.length;
      if (off) break;
    }
    if (!off && heights[i] < p.most) heights[i] += GRAIN;
  }
}

/**
 * When nobody has touched the page for a while, it snows and the snow piles up
 * on the words. The cursor flings away what it touches, and the rest melts.
 */
export function Snow() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const skyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    const page = canvas?.parentElement;
    const sky = skyRef.current;
    if (!canvas || !ctx || !page || !sky) return;

    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    let w = 0;
    let h = 0;
    let top = 0; // where the canvas sits on the page
    let flakes: Flake[] = [];
    let piles: Pile[] = [];
    let frame = 0;
    let idle = 0;
    let last = 0;
    let behind = 0;
    let back = 0; // steps since someone came back; 0 while it's snowing
    // fromX/fromY: where the cursor was at the previous step.
    const mouse = { on: false, x: 0, y: 0, fromX: 0, fromY: 0, vx: 0, vy: 0 };

    const setSky = (opacity: number, ms: number) => {
      sky.style.transitionDuration = `${ms}ms`;
      sky.style.opacity = `${opacity}`;
    };

    const stop = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      flakes = [];
      piles = [];
      ctx.clearRect(0, 0, w, h);
      setSky(0, 500);
    };

    const waitForIdle = () => {
      clearTimeout(idle);
      idle = window.setTimeout(start, IDLE_MS);
    };

    function start() {
      if (document.hidden || calm.matches) return waitForIdle();
      stop();
      // Placed on the page, not the screen, so the snow scrolls with the words.
      w = document.documentElement.clientWidth;
      h = window.innerHeight;
      top = window.scrollY;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas!.width = Math.round(w * dpr);
      canvas!.height = Math.round(h * dpr);
      canvas!.style.cssText = `top:${top}px;width:100%;height:${h}px`;
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
      setSky(1, 6000);
      piles = findWords(page!, w, h);
      const count = clamp(Math.round((w * h) / 3000), 120, 450);
      flakes = Array.from({ length: count }, () => newFlake(w, h, -5 - Math.random() * h));
      back = 0;
      last = 0;
      behind = 0;
      mouse.vx = mouse.vy = 0;
      frame = requestAnimationFrame(draw);
    }

    const active = () => {
      if (frame && !back) {
        back = 1;
        setSky(0, MELT_STEPS * STEP_MS);
      }
      waitForIdle();
    };

    const onMove = (e: PointerEvent) => {
      const x = e.clientX;
      const y = e.clientY + window.scrollY - top;
      if (mouse.on && x === mouse.x && y === mouse.y) return;
      if (mouse.on) {
        mouse.vx += x - mouse.x;
        mouse.vy += y - mouse.y;
      } else {
        mouse.on = true;
        mouse.fromX = x;
        mouse.fromY = y;
      }
      mouse.x = x;
      mouse.y = y;
      active();
    };
    const onLeave = () => {
      mouse.on = false;
      mouse.vx = mouse.vy = 0;
    };
    // A finger that lifts is gone; a mouse button that lifts isn't.
    const onUp = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") onLeave();
    };

    /** From the cursor to a point, if it touched it. Uses the cursor's whole path, so a fast swipe can't jump over snow. */
    const touch = (x: number, y: number, reach: number) => {
      const px = mouse.x - mouse.fromX;
      const py = mouse.y - mouse.fromY;
      const len2 = px * px + py * py;
      const t = len2 ? clamp(((x - mouse.fromX) * px + (y - mouse.fromY) * py) / len2, 0, 1) : 1;
      const dx = x - (mouse.fromX + px * t);
      const dy = y - (mouse.fromY + py * t);
      const dist = Math.hypot(dx, dy);
      return dist > reach ? null : { dx, dy, dist };
    };

    const fling = (f: Flake, hit: { dx: number; dy: number; dist: number }) => {
      const push = clamp(PUSH_RANGE / (hit.dist * hit.dist || 1) / 2, 1.5, 5);
      const vx = (hit.dx / (hit.dist || 1)) * push + mouse.vx * 0.3 + (Math.random() - 0.5) * 0.9;
      const vy = (hit.dy / (hit.dist || 1)) * push + mouse.vy * 0.3 - 0.3 - Math.random() * 0.9;
      const slow = Math.min(1, MAX_FLING / Math.hypot(vx, vy));
      f.vx = vx * slow;
      f.vy = vy * slow;
      f.fading = FADE_STEPS;
    };

    /** The cursor knocks the snow it passes over off the words. */
    const sweep = () => {
      const left = Math.min(mouse.x, mouse.fromX) - TOUCH;
      const right = Math.max(mouse.x, mouse.fromX) + TOUCH;
      const high = Math.min(mouse.y, mouse.fromY) - TOUCH;
      const low = Math.max(mouse.y, mouse.fromY) + TOUCH;
      for (const p of piles) {
        if (p.x > right || p.x + p.tops.length < left || p.lowest < high || p.highest - p.most > low) continue;
        let loose = 0;
        for (let i = 0; i < p.tops.length; i++) {
          if (!p.heights[i]) continue;
          const x = p.x + i;
          const y = p.tops[i] - p.heights[i] / 2;
          const hit = touch(x, y, TOUCH);
          if (!hit) continue;
          loose += p.heights[i];
          p.heights[i] = 0;
          if (loose < 7 || flakes.length > 900) continue;
          loose = 0;
          const f = { ...newFlake(w, h, y), x, lastX: x };
          fling(f, hit);
          flakes.push(f);
        }
      }
    };

    const landed = (f: Flake) => {
      for (const p of piles) {
        const i = Math.floor(f.x - p.x);
        if (i < 0 || i >= p.tops.length || p.lowest < f.lastY) continue;
        const surface = p.tops[i] - p.heights[i];
        if (surface < f.landsBelow || f.lastY > surface || f.y < surface) continue;
        land(p, i, Math.round(f.r * f.r * 20));
        return true;
      }
      return false;
    };

    const step = () => {
      if (back) back++;
      if (mouse.on && Math.hypot(mouse.vx, mouse.vy) > 0.25) sweep();
      flakes = flakes.filter((f) => {
        let gone = f.fading === 1;
        if (!gone) {
          f.lastX = f.x;
          f.lastY = f.y;
          const hit = !f.fading && mouse.on && touch(f.x, f.y, TOUCH + f.r);
          if (hit) fling(f, hit);
          if (f.fading) {
            // Air resistance: sideways speed dies off while gravity takes over again.
            f.vx -= f.vx * 0.03;
            f.vy += f.vy < f.speed ? Math.min(0.05, f.speed - f.vy) : (f.speed - f.vy) * 0.05;
            f.fading--;
          } else {
            f.vx = f.vx * 0.98 + Math.cos((f.sway += 0.05)) * f.swaySize;
          }
          f.x += f.vx;
          f.y += f.vy;
          gone = f.y > h + 5 || f.x < -5 || f.x > w + 5 || (!f.fading && landed(f));
        }
        if (!gone) return true;
        if (back) return false;
        Object.assign(f, newFlake(w, h, -5));
        return true;
      });
      mouse.fromX = mouse.x;
      mouse.fromY = mouse.y;
      mouse.vx *= 0.6;
      mouse.vy *= 0.6;
    };

    function draw(now: number) {
      // After a pause (a hidden tab), carry on instead of catching up.
      behind += Math.min(now - (last || now), 100);
      last = now;
      while (behind >= STEP_MS) {
        step();
        behind -= STEP_MS;
      }
      const between = behind / STEP_MS;
      const left = clamp(1 - back / MELT_STEPS, 0, 1);
      if (!left) return stop();

      ctx!.clearRect(0, 0, w, h);
      ctx!.fillStyle = "#fff";
      ctx!.globalAlpha = Math.min(1, left * 2);
      for (const p of piles) {
        const n = p.tops.length;
        for (let i = 0; i < n; i++) {
          if (!p.heights[i]) continue;
          const from = i;
          ctx!.beginPath();
          ctx!.moveTo(p.x + i, p.tops[i]);
          for (; i < n && p.heights[i]; i++) {
            // Averaged with its neighbors, so the top looks soft.
            const a = p.heights[i - 1] ?? 0;
            const b = p.heights[i + 1] ?? 0;
            ctx!.lineTo(p.x + i + 0.5, p.tops[i] - ((a + p.heights[i] * 2 + b) / 4) * left);
          }
          ctx!.lineTo(p.x + i, p.tops[i - 1]);
          for (let j = i - 1; j >= from; j--) ctx!.lineTo(p.x + j + 0.5, p.tops[j]);
          ctx!.fill();
        }
      }
      for (const f of flakes) {
        ctx!.globalAlpha = f.alpha * left * (f.fading ? f.fading / FADE_STEPS : 1);
        ctx!.beginPath();
        ctx!.arc(f.lastX + (f.x - f.lastX) * between, f.lastY + (f.y - f.lastY) * between, f.r, 0, Math.PI * 2);
        ctx!.fill();
      }
      frame = requestAnimationFrame(draw);
    }

    // The words move when the page changes shape, so the snow on them goes.
    let shape = "";
    const sizes = new ResizeObserver(() => {
      const now = `${document.documentElement.clientWidth}x${page.offsetHeight}`;
      if (now === shape) return;
      shape = now;
      stop();
      waitForIdle();
    });
    sizes.observe(page);
    sizes.observe(document.documentElement);
    waitForIdle();
    const passive = { passive: true };
    window.addEventListener("pointermove", onMove, passive);
    window.addEventListener("pointerdown", active, passive);
    window.addEventListener("scroll", active, passive);
    window.addEventListener("keydown", active, passive);
    document.addEventListener("visibilitychange", active);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    document.documentElement.addEventListener("pointerleave", onLeave);
    return () => {
      stop();
      clearTimeout(idle);
      sizes.disconnect();
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", active);
      window.removeEventListener("scroll", active);
      window.removeEventListener("keydown", active);
      document.removeEventListener("visibilitychange", active);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      document.documentElement.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  return (
    <>
      {/* White snow wouldn't show on the light page, so there the sky turns overcast. */}
      <div
        ref={skyRef}
        aria-hidden
        className="pointer-events-none fixed inset-0 -z-10 bg-[#c6d1db] opacity-0 transition-opacity ease-linear dark:hidden"
      />
      <canvas ref={canvasRef} aria-hidden className="pointer-events-none absolute left-0 top-0 z-10 h-0 w-0" />
    </>
  );
}
