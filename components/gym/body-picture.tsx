import type { CSSProperties } from "react";
import { bodyPictures, type BodyPictureId } from "@/lib/gym/body";
import type { Figure } from "@/lib/gym/figure/types";
import { cn } from "@/lib/utils";

/**
 * The cover picture of a plan or body part: a full body from the front, the back or both, with the trained muscles
 * glowing. Decorative, so the name must be next to it. The drawings are in public/body, where each part takes
 * its color from a `--map-<part>` variable; the glow is a second layer with only the muscles, so only its opacity moves.
 */
export function BodyPicture({ show, figure, className }: { show: BodyPictureId; figure: Figure; className?: string }) {
  const { sides, muscles } = bodyPictures[show];
  const colors = Object.fromEntries(muscles.map((muscle) => [`--map-${muscle}`, "var(--figure-muscle)"])) as CSSProperties;
  return (
    <span aria-hidden className={cn("flex size-full justify-center gap-1", className)}>
      {sides.map((side) => {
        const drawing = <use href={`/body/${figure}.svg#${side}`} />;
        return (
          <span key={side} className="relative block aspect-1/2 h-full min-w-0">
            <svg className="body-map absolute inset-0 size-full">{drawing}</svg>
            <svg className="absolute inset-0 size-full animate-muscle-glow motion-reduce:animate-none" style={colors}>
              {drawing}
            </svg>
          </span>
        );
      })}
    </span>
  );
}
