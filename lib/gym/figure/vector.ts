/** Small 3D helpers for the exercise figures. x = forward, y = up, z = the body's right. */
export type V = [number, number, number];
/** A rotation, as three columns */
export type M3 = [V, V, V];
/** A bone: turned by `r`, then moved by `t` */
export type Bone = { r: M3; t: V };

export const rad = (degrees: number) => (degrees * Math.PI) / 180;
export const clamp = (v: number, low = 0, high = 1) => Math.max(low, Math.min(high, v));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** 0 before `a`, 1 after `b`, smooth between */
export const ramp = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

export const add = (a: V, b: V, s = 1): V => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
export const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const scale = (a: V, s: number): V => [a[0] * s, a[1] * s, a[2] * s];
export const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const len = (a: V) => Math.hypot(a[0], a[1], a[2]);
export const unit = (a: V): V => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const mixV = (a: V, b: V, t: number): V => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
/** The part of `v` at a right angle to the direction `u`, length 1 */
export const perp = (v: V, u: V): V => {
  const p = add(v, u, -dot(v, u));
  return len(p) < 1e-4 ? unit(cross(u, Math.abs(u[0]) < 0.8 ? [1, 0, 0] : [0, 1, 0])) : unit(p);
};

export const same: M3 = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
export const turn = (m: M3, v: V): V => [m[0][0] * v[0] + m[1][0] * v[1] + m[2][0] * v[2], m[0][1] * v[0] + m[1][1] * v[1] + m[2][1] * v[2], m[0][2] * v[0] + m[1][2] * v[1] + m[2][2] * v[2]];
export const times = (a: M3, b: M3): M3 => [turn(a, b[0]), turn(a, b[1]), turn(a, b[2])];
export const flip = (m: M3): M3 => [[m[0][0], m[1][0], m[2][0]], [m[0][1], m[1][1], m[2][1]], [m[0][2], m[1][2], m[2][2]]];
/** Turns `v` around the axis `k` */
export const spin = (v: V, k: V, angle: number): V => { const c = Math.cos(angle); return add(add(scale(v, c), cross(k, v), Math.sin(angle)), k, dot(k, v) * (1 - c)); };
export const about = (k: V, angle: number): M3 => [spin([1, 0, 0], k, angle), spin([0, 1, 0], k, angle), spin([0, 0, 1], k, angle)];
/** The shortest turn from one direction to another */
export const swingTo = (a: V, b: V): M3 => { const k = cross(a, b); return len(k) < 1e-5 ? same : about(unit(k), Math.atan2(len(k), dot(a, b))); };
/** Axes along `dir`, with the second one toward `side` */
export const axes = (dir: V, side: V): M3 => { const x = unit(dir), y = perp(side, x); return [x, y, cross(x, y)]; };
/** The angle from `a` to `b` around an axis */
export const angleOn = (axis: V, a: V, b: V) => { const p = perp(a, axis), q = perp(b, axis); return Math.atan2(dot(cross(p, q), axis), dot(p, q)); };
/** Between two rotations */
export function mixTurn(a: M3, b: M3, t: number): M3 {
  if (t <= 0 || a === b) return a;
  if (t >= 1) return b;
  const d = times(b, flip(a));
  const angle = Math.acos(clamp((d[0][0] + d[1][1] + d[2][2] - 1) / 2, -1, 1));
  if (angle < 1e-4) return a;
  let k: V = [d[1][2] - d[2][1], d[2][0] - d[0][2], d[0][1] - d[1][0]];
  if (len(k) < 1e-4) k = [Math.sqrt(Math.max(0, (d[0][0] + 1) / 2)), Math.sqrt(Math.max(0, (d[1][1] + 1) / 2)), Math.sqrt(Math.max(0, (d[2][2] + 1) / 2))];
  return times(about(unit(k), angle * t), a);
}
export const place = (bone: Bone, p: V): V => add(turn(bone.r, p), bone.t);
/** A bone turned by `r` whose resting point `rest` ends up at `to` */
export const pin = (r: M3, rest: V, to: V): Bone => ({ r, t: sub(to, turn(r, rest)) });
/** Makes a bone longer or shorter along its own direction `u` */
export const stretch = (r: M3, u: V, k: number): M3 => { const f = (e: V) => add(e, u, dot(e, u) * (k - 1)); return times(r, [f([1, 0, 0]), f([0, 1, 0]), f([0, 0, 1])]); };
/**
 * Two bones from `a` toward `b`: the joint between them, and where the end lands. The last bit before the limb is
 * fully straight goes slower (the bones give a little), so knees and elbows don't snap.
 */
export function bend(a: V, b: V, first: number, second: number, toward: V, soft = 0.9): [V, V] {
  const line = sub(b, a), u = unit(line), whole = first + second;
  const d = clamp(len(line), Math.abs(first - second) + 0.3, whole + 0.6);
  const eased = d > whole - soft ? whole - soft * Math.exp(-(d - whole + soft) / soft) : d, k = d / eased;
  const middle = (first * first - second * second + eased * eased) / (2 * eased);
  return [add(add(a, u, middle * k), perp(toward, u), Math.sqrt(Math.max(0, first * first - middle * middle)) * k), add(a, u, d)];
}
