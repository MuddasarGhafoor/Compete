import type { Prop } from "./types";
import { FLOOR, type Solved } from "./pose";
import { add, axes, cross, len, mixV, scale, sub, unit, type V } from "./vector";

/** Triangles of one color: x, y, z and the direction, six numbers a corner */
export type Part = { color: PropColor; points: number[] };
export type PropColor = "wood" | "legs" | "handle" | "weight" | "band" | "wall";

const box = (to: number[], a: V, b: V) => {
  for (const d of [0, 1, 2])
    for (const s of [0, 1]) {
      const e = (d + 1) % 3, f = (d + 2) % 3, n: V = [0, 0, 0];
      n[d] = s ? 1 : -1;
      const q = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([i, j]) => { const p: V = [0, 0, 0]; p[d] = s ? b[d] : a[d]; p[e] = i ? b[e] : a[e]; p[f] = j ? b[f] : a[f]; return p; });
      for (const i of [0, 1, 2, 0, 2, 3]) to.push(...q[i], ...n);
    }
};
const rod = (to: number[], a: V, b: V, radius: number) => {
  if (len(sub(b, a)) < 0.1) return;
  const [u, e, f] = axes(sub(b, a), [0.3, 1, 0.2]), sides = 18;
  const corner = (k: number): V => add(scale(e, Math.cos((k / sides) * 2 * Math.PI)), f, Math.sin((k / sides) * 2 * Math.PI));
  for (let k = 0; k < sides; k++) {
    const n = corner(k), m = corner(k + 1);
    const [a1, a2, b1, b2] = [add(a, n, radius), add(a, m, radius), add(b, n, radius), add(b, m, radius)];
    to.push(...a1, ...n, ...a2, ...m, ...b1, ...n, ...a2, ...m, ...b2, ...m, ...b1, ...n);
    for (const [c, p, q, d] of [[a, a1, a2, scale(u, -1)], [b, b1, b2, u]] as const) to.push(...c, ...d, ...p, ...d, ...q, ...d);
  }
};

/** Chairs, walls, dumbbells and bands, held by the hands of `solve` */
export function drawProps(props: Prop[], { grips, points: p }: Solved): Part[] {
  const parts: Part[] = [];
  const part = (color: PropColor) => { const points: number[] = []; parts.push({ color, points }); return points; };
  const dumbbell = (at: V, axis: V, half = 5.4) => {
    rod(part("handle"), add(at, axis, -half - 4), add(at, axis, half + 4), 1.3);
    const weight = part("weight");
    for (const s of [-1, 1]) { rod(weight, add(at, axis, half * s), add(at, axis, (half + 2.8) * s), 5); rod(weight, add(at, axis, (half + 2.8) * s), add(at, axis, (half + 4.4) * s), 3.9); }
  };
  for (const prop of props) {
    if (prop.kind === "wall") {
      // One side is enough: the wall is see-through.
      const wall = part("wall"), high = p.ankleR[1] > 100 ? 190 : 128;
      for (const [y, z] of [[0, -50], [high, -50], [high, 50], [0, -50], [high, 50], [0, 50]]) wall.push(prop.x, y, z, prop.x < 100 ? 1 : -1, 0, 0);
    }
    if (prop.kind === "chair") {
      const top = FLOOR - (prop.top ?? 120), right = prop.x + prop.width;
      box(part("wood"), [prop.x, top - 4, -19], [right, top, 19]);
      const legs = part("legs");
      for (const x of [prop.x + 1.5, right - 4.5]) for (const z of [-17, 14]) box(legs, [x, 0, z], [x + 3, top - 4, z + 3]);
    }
    if (prop.kind === "dumbbell") {
      if (prop.hands === "together") dumbbell(mixV(p.palmAtR, p.palmAtL, 0.5), unit(sub(p.palmAtL, p.palmAtR)), 3.6);
      else grips.forEach((grip, i) => { if (!i || prop.hands !== "near") dumbbell(grip.at, grip.axis); });
    }
    if (prop.kind === "band") {
      const band = part("band"), thick = 0.8;
      const hands = grips.map((grip) => grip.at), feet = ["R", "L"].map((s): V => add(mixV(p["ankle" + s], p["toe" + s], 0.7), p["soleDir" + s], 3.4));
      // Ends of the band stick out of the fists a little.
      if (prop.to !== "ankles") grips.forEach((grip) => rod(band, add(grip.at, grip.axis, -4.6), add(grip.at, grip.axis, 4.6), thick * 1.4));
      if (prop.to === "hands") rod(band, hands[0], hands[1], thick);
      else if (prop.to === "ankles") {
        const [a, b] = [p.ankleR, p.ankleL].map((v): V => add(v, [0, 5, 0])), across = scale(unit(cross(sub(b, a), [0, 1, 0])), 4.6);
        rod(band, add(a, across), add(b, across), thick);
        rod(band, sub(a, across), sub(b, across), thick);
      } else if (prop.to === "feet") hands.forEach((hand, i) => rod(band, hand, feet[i], thick));
      else if (prop.to === "foot") hands.forEach((hand) => rod(band, hand, feet[0], thick));
      else {
        // Around the back, under the arms
        const back = [p.backR, p.backL];
        hands.forEach((hand, i) => rod(band, hand, back[i], thick));
        rod(band, back[0], back[1], thick);
      }
    }
  }
  return parts;
}
