"use client";

import { useEffect, useMemo, useRef } from "react";
import { drawPose, poseAt, viewBox, type Figure, type Motion } from "@/lib/gym/rig";
import { cn } from "@/lib/utils";

type ExerciseFigureProps = {
  motion: Motion;
  figure: Figure;
  /** What the picture shows, for screen readers. Leave out when the name is next to it. */
  label?: string;
  paused?: boolean;
  /** For lists: a still picture of the exercise's second position that moves under the mouse */
  still?: boolean;
  /** For the other side of one-sided exercises */
  mirrored?: boolean;
  className?: string;
};

const FRAME = 1000 / 30;

/**
 * The moving figure of an exercise. Only moves while it's on screen (or under the mouse); people who asked for less
 * motion see the exercise's second position as a still picture.
 */
export function ExerciseFigure({ motion, figure, label, paused = false, still = false, mirrored = false, className }: ExerciseFigureProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  // The second position says the most about an exercise.
  const stillTime = motion.seconds / motion.frames.length;
  const timeRef = useRef(still ? stillTime : 0);
  const start = useMemo(() => drawPose(motion, figure, motion.frames[still ? 1 % motion.frames.length : 0]), [motion, figure, still]);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const paths = svg.querySelectorAll("path");
    const painted: string[] = [];
    const draw = (time: number) => {
      const shapes = drawPose(motion, figure, poseAt(motion, time));
      paths.forEach((path, index) => {
        const shape = shapes[index];
        if (!shape) return;
        path.setAttribute("d", shape.d);
        // An arm that moves in front of the body changes places with it, so the colors change too.
        if (painted[index] === shape.color) return;
        painted[index] = shape.color;
        path.style.fill = shape.line ? "none" : `var(--figure-${shape.color})`;
        path.style.stroke = shape.line ? `var(--figure-${shape.color})` : "none";
        path.style.strokeWidth = String(shape.line ?? 0);
      });
    };

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      draw(stillTime);
      return;
    }
    draw(timeRef.current);
    if (paused) return;

    let frame = 0;
    let last = 0;
    const step = (now: number) => {
      if (now - last >= FRAME) {
        // A hidden tab stops the frames; don't jump ahead afterwards.
        if (last) timeRef.current += Math.min(now - last, 100) / 1000;
        last = now;
        draw(timeRef.current);
      }
      frame = requestAnimationFrame(step);
    };
    if (still) {
      const card = svg.closest("button, a") ?? svg;
      const play = () => {
        cancelAnimationFrame(frame);
        last = 0;
        frame = requestAnimationFrame(step);
      };
      const stop = () => {
        cancelAnimationFrame(frame);
        timeRef.current = stillTime;
        draw(stillTime);
      };
      card.addEventListener("mouseenter", play);
      card.addEventListener("mouseleave", stop);
      return () => {
        card.removeEventListener("mouseenter", play);
        card.removeEventListener("mouseleave", stop);
        cancelAnimationFrame(frame);
      };
    }
    const observer = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      last = 0;
      if (entry.isIntersecting) frame = requestAnimationFrame(step);
    });
    observer.observe(svg);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [motion, figure, paused, still, stillTime]);

  return (
    <svg
      ref={svgRef}
      viewBox={viewBox(motion)}
      data-figure={figure}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cn("block size-full", mirrored && "-scale-x-100", className)}
    >
      {start.map((shape, index) => (
        <path
          key={index}
          d={shape.d}
          style={
            shape.line
              ? { fill: "none", stroke: `var(--figure-${shape.color})`, strokeWidth: shape.line }
              : { fill: `var(--figure-${shape.color})` }
          }
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
    </svg>
  );
}
