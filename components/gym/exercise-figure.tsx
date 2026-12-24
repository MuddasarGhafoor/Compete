"use client";

import { useEffect, useRef, useState } from "react";
import { Dumbbell } from "lucide-react";
import { loadMesh, type Mesh } from "@/lib/gym/figure/mesh";
import { stillTime } from "@/lib/gym/figure/pose";
import { getStage, type Stage } from "@/lib/gym/figure/stage";
import type { Figure, Motion } from "@/lib/gym/figure/types";
import { cn } from "@/lib/utils";

type ExerciseFigureProps = {
  motion: Motion;
  figure: Figure;
  /** What the picture shows, for screen readers. Leave out when the name is next to it. */
  label?: string;
  paused?: boolean;
  /** For lists: a still picture of the exercise's best moment that moves under the mouse */
  still?: boolean;
  /** For the other side of one-sided exercises */
  mirrored?: boolean;
  className?: string;
};

/** At most 60 pictures a second, also on faster screens */
const FRAME = 15;

/**
 * The moving 3D figure of an exercise. Only moves while it's on screen (or under the mouse); people who asked for less
 * motion see its best moment as a still picture. Browsers without 3D drawing show an icon.
 */
export function ExerciseFigure({ motion, figure, label, paused = false, still = false, mirrored = false, className }: ExerciseFigureProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const timeRef = useRef(still ? stillTime(motion) : 0);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");

  useEffect(() => {
    let stop: (() => void) | undefined;
    let gone = false;
    loadMesh(figure)
      .then((mesh) => {
        const canvas = canvasRef.current;
        if (gone || !canvas) return;
        const stage = getStage();
        if (!stage) throw new Error("No 3D drawing in this browser");
        stop = show(canvas, stage, mesh, { motion, paused, still, timeRef, onReady: () => setState("ready") });
      })
      .catch(() => {
        if (!gone) setState("failed");
      });
    return () => {
      gone = true;
      stop?.();
    };
  }, [motion, figure, paused, still]);

  const about = { role: label ? "img" : undefined, "aria-label": label, "aria-hidden": label ? undefined : true };
  if (state === "failed")
    return (
      <span {...about} className={cn("flex size-full items-center justify-center text-muted-foreground", className)}>
        <Dumbbell className="size-1/3 max-h-12 max-w-12" />
      </span>
    );
  return (
    <canvas
      ref={canvasRef}
      {...about}
      className={cn("block size-full transition-opacity duration-300", state === "loading" && "opacity-0", mirrored && "-scale-x-100", className)}
    />
  );
}

type ShowOptions = {
  motion: Motion;
  paused: boolean;
  still: boolean;
  timeRef: { current: number };
  onReady: () => void;
};

/** Draws the figure on `canvas` and keeps it moving. Returns what stops it. */
function show(canvas: HTMLCanvasElement, stage: Stage, mesh: Mesh, { motion, paused, still, timeRef, onReady }: ShowOptions) {
  const picture = canvas.getContext("2d")!;
  const best = stillTime(motion);
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (calm) timeRef.current = best;
  let visible = false;
  let drawn = false;

  const draw = () => {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.round(canvas.clientWidth * ratio);
    const height = Math.round(canvas.clientHeight * ratio);
    if (!visible || !width || !height || stage.lost) return;
    stage.draw(mesh, motion, timeRef.current, width, height, document.documentElement.classList.contains("dark"));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    } else picture.clearRect(0, 0, width, height);
    picture.drawImage(stage.canvas, 0, 0, width, height, 0, 0, width, height);
    if (!drawn) onReady();
    drawn = true;
  };

  let frame = 0;
  let last = 0;
  const step = (now: number) => {
    if (now - last >= FRAME) {
      // A hidden tab stops the frames; don't jump ahead afterwards.
      if (last) timeRef.current += Math.min(now - last, 100) / 1000;
      last = now;
      draw();
    }
    frame = requestAnimationFrame(step);
  };
  const play = () => {
    cancelAnimationFrame(frame);
    last = 0;
    frame = requestAnimationFrame(step);
  };
  const rest = () => {
    cancelAnimationFrame(frame);
    timeRef.current = best;
    draw();
  };

  const moves = !calm && !paused;
  const screen = new IntersectionObserver(
    ([entry]) => {
      visible = entry.isIntersecting;
      if (visible) draw();
      if (still) return;
      if (visible && moves) play();
      else cancelAnimationFrame(frame);
    },
    { rootMargin: still ? "200px" : "0px" },
  );
  screen.observe(canvas);
  const size = new ResizeObserver(draw);
  size.observe(canvas);
  const theme = new MutationObserver(draw);
  theme.observe(document.documentElement, { attributeFilter: ["class"] });
  stage.canvas.addEventListener("webglcontextrestored", draw);
  const card = still && moves ? (canvas.closest("button, a") ?? canvas) : null;
  card?.addEventListener("mouseenter", play);
  card?.addEventListener("mouseleave", rest);

  return () => {
    cancelAnimationFrame(frame);
    screen.disconnect();
    size.disconnect();
    theme.disconnect();
    stage.canvas.removeEventListener("webglcontextrestored", draw);
    card?.removeEventListener("mouseenter", play);
    card?.removeEventListener("mouseleave", rest);
  };
}
