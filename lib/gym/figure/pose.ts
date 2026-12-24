import type { Figure, Hold, Motion, Point, Pose, Prop } from "./types";
import { BONES } from "./format";
import type { Mesh } from "./mesh";
import { about, add, angleOn, axes, bend, clamp, cross, dot, flip, len, mix, mixTurn, mixV, perp, pin, place, rad, ramp, same, scale, spin, stretch, sub, swingTo, times, turn, unit, type Bone, type M3, type V } from "./vector";

/** Poses are written on a 200 x 170 picture with the floor at y = 157. Here the floor is 0 and y goes up. */
export const FLOOR = 157;
const isFront = (motion: Motion) => motion.view === "front";

type Body = { hip: V; up: V; front: V; out: V; hands: [V, V]; feet: [V, V] };
const shoulders: Record<Figure, number> = { boy: 16, girl: 14 };

/** From the flat picture to a body in space */
function inSpace(motion: Motion, figure: Figure, pose: Pose): Body {
  const l = rad(pose.l), s = Math.sin(l), c = Math.cos(l);
  if (isFront(motion)) {
    const at = (p: Point, depth: number): V => [100 + (p[2] ?? depth), FLOOR - p[1], 100 - p[0]];
    // In a squat the hips go back and the chest leans forward a little.
    const drop = Math.abs(pose.l) < 45 ? Math.max(0, pose.h[1] - 82) : 0;
    const lean = rad(Math.min(26, drop * 0.75));
    const up = unit([Math.sin(lean), c * Math.cos(lean), -s * Math.cos(lean)]);
    const out: V = [0, s, c];
    const hip = at(pose.h, -Math.min(17, drop * 0.55));
    const neck = add(hip, up, 46);
    // Hands drawn over the body are in front of it.
    const hand = (p: Point): V => {
      const y = FLOOR - p[1], inside = Math.abs(100 - p[0] - neck[2]) < 17 && y < neck[1] + 14 && y > hip[1] - 6;
      return at(p, neck[0] - 100 + (inside ? 17 : 3));
    };
    return { hip, up, out, front: unit(cross(up, out)), hands: [hand(pose.a), hand(pose.b ?? pose.a)], feet: [at(pose.f, 0), at(pose.g ?? pose.f, 0)] };
  }
  const near = (p: Point, side: number): V => [p[0], FLOOR - p[1], p[2] ?? side];
  const far = (p: Point, side: number): V => [p[0], FLOOR - p[1], -(p[2] ?? side)];
  const hands = shoulders[figure] + 1.5, feet = 8.4;
  const up: V = [s, c, 0], roll = rad(pose.r ?? 0);
  return {
    hip: near(pose.h, 0), up, front: spin([c, -s, 0], up, roll), out: spin([0, 0, 1], up, roll),
    hands: [near(pose.a, hands), far(pose.b ?? pose.a, hands)],
    feet: [near(pose.f, feet), far(pose.g ?? pose.f, feet)],
  };
}

type Values = "l" | "k" | "c" | "w" | "r" | "t" | "u" | "n" | "m" | "e" | "o";
const valueOf = (pose: Pose, key: Values): number =>
  key === "u" ? (pose.u ?? pose.t ?? 0) : key === "m" ? (pose.m ?? pose.n ?? 0) : key === "e" ? (pose.e ?? 1) : key === "o" ? (pose.o ?? pose.e ?? 1) : (pose[key] ?? 0);

type Moment = { from: Pose; to: Pose; t: number; /** Between two values, or on a smooth curve through poses that are passed without stopping */ curve: (value: (pose: Pose) => number, stays?: (a: Pose, b: Pose) => boolean) => number; flowing: boolean };
/** Where the movement is: between two poses, `t` of the way */
export function momentAt({ frames, seconds }: Motion, time: number): Moment {
  const count = frames.length;
  if (count === 1) return { from: frames[0], to: frames[0], t: 0, curve: (value) => value(frames[0]), flowing: false };
  const parts = frames.map((pose) => pose.s ?? 1), whole = parts.reduce((sum, part) => sum + part, 0);
  let left = ((((time / seconds) % 1) + 1) % 1) * whole;
  let index = 0;
  while (index < count - 1 && left >= parts[index]) left -= parts[index++];
  const next = (index + 1) % count, from = frames[index], to = frames[next], part = parts[index];
  // A short stop at each pose makes slow movements easier to read.
  const long = (part / whole) * seconds, pause = long > 0.8 ? 0.12 : long > 0.3 ? 0.08 : 0;
  const a = from.via || from.air ? 0 : pause, b = to.via || to.air ? 0 : pause;
  const x = clamp((left / part - a) / (1 - a - b)), t = x * x * (3 - 2 * x);
  const flowing = Boolean(from.via || to.via);
  if (!flowing) return { from, to, t, flowing, curve: (value) => mix(value(from), value(to), t) };
  const before = frames[(index + count - 1) % count], after = frames[(next + 1) % count];
  const dBefore = parts[(index + count - 1) % count], dAfter = parts[next];
  return {
    from, to, t, flowing,
    curve: (value, stays) => {
      const p = value(from), q = value(to);
      const stop = (pose: Pose, a: Pose, b: Pose) => !pose.via || Boolean(stays && (stays(a, pose) || stays(pose, b)));
      const v0 = !stop(from, before, to) ? ((q - value(before)) / (part + dBefore)) * part : 0, v1 = !stop(to, from, after) ? ((value(after) - p) / (part + dAfter)) * part : 0;
      return (2 * x ** 3 - 3 * x * x + 1) * p + (x ** 3 - 2 * x * x + x) * v0 + (3 * x * x - 2 * x ** 3) * q + (x ** 3 - x * x) * v1;
    },
  };
}

/** The moment that says the most about an exercise: usually its second real pose */
export function stillTime({ frames, seconds, still }: Motion): number {
  const best = still ?? frames.findIndex((pose, i) => i > 0 && !pose.via), whole = frames.reduce((sum, pose) => sum + (pose.s ?? 1), 0);
  return (frames.slice(0, Math.max(0, best)).reduce((sum, pose) => sum + (pose.s ?? 1), 0) / whole) * seconds;
}

/** Moves a hand or foot between two poses on a curve around its shoulder or hip, so straight stays straight. */
function swing(from: V, to: V, roots: [V, V, V], t: number, front: V, side: number, view: "side" | "front", /** How high a step along the floor goes; null = no step */ step: number | null): V {
  const straight = mixV(from, to, t), distance = len(sub(to, from));
  if (distance < 6) return straight;
  // Steps along the floor are lifted.
  if (step !== null && from[1] < 31 && to[1] < 31 && Math.min(from[1], to[1]) < 21) return add(straight, [0, 1, 0], step);
  const a = sub(from, roots[0]), b = sub(to, roots[1]), ua = unit(a), ub = unit(b);
  let angle = Math.acos(clamp(dot(ua, ub), -1, 1));
  if (angle < 0.05) return add(roots[2], mixV(a, b, t));
  if (angle > 1.75) {
    // A half circle: forward for a figure seen from the side, out to the side for one seen from the front
    const [i, j, k] = view === "side" ? [0, 1, 2] : [2, 1, 0], way = view === "side" ? front : ([0, 0, side] as V);
    const ra = Math.hypot(a[i], a[j]), rb = Math.hypot(b[i], b[j]);
    if (ra > 14 && rb > 14) {
      const start = Math.atan2(a[j], a[i]);
      let turnBy = Math.atan2(b[j], b[i]) - start;
      turnBy = Math.atan2(Math.sin(turnBy), Math.cos(turnBy));
      const half = start + turnBy / 2;
      if (Math.cos(half) * way[i] + Math.sin(half) * way[j] < 0) turnBy -= Math.sign(turnBy) * 2 * Math.PI;
      const r = mix(ra, rb, t), at: V = [0, 0, 0];
      at[i] = Math.cos(start + turnBy * t) * r;
      at[j] = Math.sin(start + turnBy * t) * r;
      at[k] = mix(a[k], b[k], t);
      return add(roots[2], at);
    }
  }
  let axis = cross(ua, ub);
  if (len(axis) < 0.05) axis = cross(ua, front);
  axis = unit(axis);
  if (angle > 1.75 && dot(spin(ua, axis, angle / 2), front) < 0) angle -= 2 * Math.PI;
  return add(roots[2], spin(ua, axis, angle * t), mix(len(a), len(b), t));
}

const kneeOf = (pose: Pose, i: number) => (i ? pose.kg : pose.kf);
const between = ({ from, curve }: Moment): Pose => {
  const point = (value: (pose: Pose) => Point): Point => [curve((p) => value(p)[0]), curve((p) => value(p)[1])];
  const pose: Pose = { ...from, h: point((p) => p.h) };
  for (const key of ["l", "k", "c", "w", "r", "t", "u", "n", "m"] as const) pose[key] = curve((p) => valueOf(p, key));
  return pose;
};

/** What a hand does in a pose, from where it is */
function holdOf(motion: Motion, pose: Pose, side: 0 | 1): Hold {
  const said = side ? (pose.q ?? pose.p) : pose.p;
  if (said) return said;
  const [x, y] = (side && pose.b) || pose.a;
  const props = motion.props ?? [];
  if (props.some((p) => p.kind === "wall" && Math.abs(x - p.x) < 9)) return "wall";
  const weight = props.find((p) => p.kind === "dumbbell");
  if (weight?.kind === "dumbbell" && weight.hands === "together") return "cup";
  if (weight?.kind === "dumbbell" && !(side && weight.hands === "near")) return "grip";
  if (props.some((p) => p.kind === "band" && p.to !== "ankles")) return "grip";
  if (props.some((p) => p.kind === "chair" && x > p.x - 4 && x < p.x + p.width + 6 && Math.abs(y - (p.top ?? 120)) < 9)) return "flat";
  return y > 143 ? "flat" : "free";
}
/** Bend of the finger joints, added up from the hand to the tip; the last three are the thumb */
const fingers: Record<Hold, number[]> = {
  free: [16, 36, 50, 4, 10, 16], fist: [72, 165, 230, 22, 50, 80], grip: [58, 140, 196, 18, 44, 70], flat: [0, 0, 0, 0, 0, 0], wall: [2, 4, 6, 0, 0, 0],
  head: [10, 24, 36, 0, 4, 8], hips: [12, 26, 38, 0, 0, 0], palms: [0, 0, 0, 0, 0, 0], back: [8, 18, 26, 4, 8, 12], foot: [40, 95, 130, 14, 34, 52], shin: [28, 60, 84, 8, 20, 32], knee: [16, 38, 54, 0, 6, 12],
  cup: [14, 40, 62, 4, 12, 20],
};

export type Solved = {
  /** Three rows of four numbers per bone */
  bones: Float32Array;
  /** Where each hand holds something: middle of the fist and the direction of the bar */
  grips: { at: V; axis: V; on: number }[];
  /** For equipment and checks */
  points: Record<string, V>;
  holds: [Hold, Hold][];
};

const restAxes: M3 = flip([[-1, 0, 0], [0, 1, 0], [0, 0, 1]]);
const probeCache = new WeakMap<Mesh, Map<number, number[]>>();
const probeLists = (mesh: Mesh) => {
  let lists = probeCache.get(mesh);
  if (!lists) {
    lists = new Map();
    for (const p of mesh.probes) { let best = 0; for (let k = 1; k < 4; k++) if (mesh.weight[p * 4 + k] > mesh.weight[p * 4 + best]) best = k; const id = mesh.bone[p * 4 + best]; lists.set(id, [...(lists.get(id) ?? []), p]); }
    probeCache.set(mesh, lists);
  }
  return lists;
};
const boneId = Object.fromEntries(BONES.map((name, i) => [name, i]));
export const pointOf = (mesh: Mesh, i: number): V => [mesh.position[i * 3] / 256, mesh.position[i * 3 + 1] / 256, mesh.position[i * 3 + 2] / 256];
/** The lowest point of some bones */
function lowest(mesh: Mesh, bones: Record<string, Bone>, names: string[]): number {
  const lists = probeLists(mesh);
  let low = Infinity;
  for (const name of names) { const bone = bones[name]; for (const p of lists.get(boneId[name]) ?? []) { const v = pointOf(mesh, p); low = Math.min(low, bone.r[0][1] * v[0] + bone.r[1][1] * v[1] + bone.r[2][1] * v[2] + bone.t[1]); } }
  return low;
}
const fingerBones = ["hand", ...[1, 2, 3, 4, 5].flatMap((n) => [1, 2, 3].map((k) => `f${n}${k}`))];
const TRUNK = ["pelvis", "spine1", "spine2", "spine3", "chest"];

/** The whole body at a moment of the movement */
export function solve(mesh: Mesh, motion: Motion, time: number): Solved {
  const { joints: J, figure } = mesh;
  const moment = momentAt(motion, time), { from, to, t } = moment;
  const pose = between(moment), front = isFront(motion);
  const body = inSpace(motion, figure, pose), a = inSpace(motion, figure, from), b = inSpace(motion, figure, to);
  const known = new Map<Pose, Body>([[from, a], [to, b]]);
  const bodyOf = (p: Pose) => { if (!known.has(p)) known.set(p, inSpace(motion, figure, p)); return known.get(p)!; };
  // Hands and feet that stay in one place until the next pose don't move with the rest.
  const flow = (at: (body: Body) => V) => {
    const stays = (p: Pose, q: Pose) => len(sub(at(bodyOf(p)), at(bodyOf(q)))) < 0.6;
    return [0, 1, 2].map((d) => moment.curve((p) => at(bodyOf(p))[d], stays)) as V;
  };
  const view = front ? "front" : "side";
  const roots = (height: number, side: number) => [a, b, body].map((x) => add(add(x.hip, x.up, height), x.out, side)) as [V, V, V];
  // A hand or foot that leaves the floor goes up first and then away; coming back, it comes down last.
  const lifted = (at: V, start: V, end: V, planted: [boolean, boolean], foot: boolean): V => {
    // A leg that swings up anyway hardly needs it.
    const height = Math.min(9, Math.hypot(end[0] - start[0], end[2] - start[2]) / 4) * (foot && Math.abs(end[1] - start[1]) > 10 ? 0.35 : 1), up = (x: number) => 3.5 * Math.sqrt(x) * (1 - x) ** 2;
    const x = clamp(t);
    return add(at, [0, 1, 0], planted[0] === planted[1] ? 0 : height * up(planted[0] ? x : 1 - x));
  };
  const stands = (p: Pose, b: Body, part: "hands" | "feet", i: 0 | 1) =>
    !p.via && (part === "feet" ? b.feet[i][1] < 21 && b.hip[1] > 30 && Math.abs(valueOf(p, i ? "u" : "t")) < 85 : holdOf(motion, p, i) === "flat" && b.hands[i][1] < 14);
  // Walking on the spot: while one hand or foot steps forward in the air, the other pushes the floor back.
  const pushes = (part: "hands" | "feet", i: number) => !front && b[part][i][0] - a[part][i][0] < -4 && b[part][1 - i][0] - a[part][1 - i][0] > 4;
  /** A straight leg that is lifted swings from the hip and stays straight. */
  const legLength = len(sub(J.kneeR, J.hipR)) + len(sub(J.ankleR, J.kneeR));
  const straight = (i: number, onFloor: [boolean, boolean]) => onFloor[0] !== onFloor[1] && [a, b].every((x) => len(sub(x.feet[i], add(x.hip, x.out, (i ? -1 : 1) * 8.4))) > 0.955 * legLength);
  const stepHeight = (from: V, to: V) => { const d = len(sub(to, from)); return d < 4 ? 0 : Math.min(view === "front" ? 5 : 10, d / 3.5) * Math.sin(Math.PI * clamp(t)) ** 0.6; };
  const [hands, feet] = ([["hands", 44, shoulders[figure]], ["feet", 0, 8.4]] as const).map(([part, height, wide]) =>
    [0, 1].map((i) => { const side = i ? -1 : 1, onFloor: [boolean, boolean] = [stands(from, a, part, i as 0 | 1), stands(to, b, part, i as 0 | 1)];
      if (part === "feet" && !moment.flowing && straight(i, onFloor)) return add(swing(a[part][i], b[part][i], roots(height, side * wide), t, body.front, side, view, null), [0, 1, 0], 3 * Math.sin(Math.PI * clamp(t)) ** 0.6);
      const at = moment.flowing ? flow((x) => x[part][i]) : swing(a[part][i], b[part][i], roots(height, side * wide), t, body.front, side, view, pushes(part, i) ? 0 : stepHeight(a[part][i], b[part][i])); return lifted(at, a[part][i], b[part][i], onFloor, part === "feet"); }),
  );
  // A leg with a given knee moves by its hip and knee: the thigh sweeps from one direction to the other, the shin follows.
  const legs = ([0, 1] as const).map((i) => {
    if (front || (!kneeOf(from, i) && !kneeOf(to, i))) return null;
    const side = i ? -1 : 1, thigh = len(sub(J.kneeR, J.hipR)), shin = len(sub(J.ankleR, J.kneeR)), root = (x: Body) => add(x.hip, x.out, side * 8.4);
    const ways = ([[from, a], [to, b]] as const).map(([p, x]) => {
      const given = kneeOf(p, i), hip = root(x), line = sub(x.feet[i], hip);
      const upper = given ? unit(sub([given[0], FLOOR - given[1], side * (given[2] ?? 8.4)], hip)) : unit(sub(bend(hip, x.feet[i], thigh, shin, add(unit([-line[1], line[0], 0]), [0, 0, 1], side * 0.16))[0], hip));
      return [upper, unit(sub(x.feet[i], add(hip, upper, thigh)))] as const;
    });
    const sweep = (p: V, q: V) => turn(mixTurn(same, swingTo(p, q), t), p), high = Math.sin(Math.PI * clamp(t));
    const upper = unit(add(sweep(ways[0][0], ways[1][0]), [0, 1, 0], 0.3 * high)), lower = sweep(ways[0][1], ways[1][1]);
    const knee = add(root(body), upper, thigh);
    return { knee, foot: add(knee, lower, shin), free: mix(kneeOf(from, i) ? 1 : 0, kneeOf(to, i) ? 1 : 0, t) };
  });
  const out: Record<string, Bone> = {}, points: Record<string, V> = {};

  // Trunk: a curve from the hips to the neck. Low hips rest on the floor (the check below lifts them to the right height).
  const { up, out: right } = body;
  const hip: V = add(body.hip, [0, 1, 0], -7 * (1 - ramp(12.5, 18, body.hip[1])));
  const curve = rad(pose.c ?? 0), hipUp = spin(up, right, curve / 2), chestUp = spin(up, right, -curve / 2);
  const H = J.neck[1], neckAt = add(hip, up, H), bow = add(hip, hipUp, H / 2);
  const spine = (h: number): V => (h <= 0 ? add(hip, hipUp, h * H) : add(add(scale(hip, (1 - h) ** 2), bow, 2 * h * (1 - h)), neckAt, h * h));
  const slice = (h: number) => {
    const angle = rad(pose.w ?? 0) * clamp((h - 0.1) / 0.7), along = unit(mixV(hipUp, chestUp, clamp(h)));
    const o = spin(right, up, angle);
    return [o, along, spin(unit(cross(along, right)), up, angle)] as M3;
  };
  const trunk = (rest: V): Bone => { const h = rest[1] / H, s = slice(h); return pin(times(s, restAxes), rest, add(spine(h), s[2], rest[2])); };
  out.pelvis = trunk([0, 0, 0]);
  for (const name of ["spine1", "spine2", "spine3"]) out[name] = trunk(J[name]);
  out.chest = trunk([0, J.armR[1] - 4, J.chest[2]]);
  const low = lowest(mesh, out, TRUNK);
  let rise = Math.max(0, 0.15 - low);
  const near = 1 - ramp(21, 27, body.hip[1]);
  if (near)
    for (const i of [0, 1]) {
      const S = i ? "L" : "R", at = place(out.pelvis, J["hip" + S]);
      const r = times(axes(sub(feet[i], at), body.front), flip(axes(sub(J["knee" + S], J["hip" + S]), [0, 0, 1])));
      if (feet[i][1] < 24) rise = Math.max(rise, near * Math.min(4, 0.1 - lowest(mesh, { ["thigh2" + S]: pin(r, J["hip" + S], at) }, ["thigh2" + S])));
    }
  for (const name of TRUNK) out[name] = { r: out[name].r, t: add(out[name].t, [0, rise, 0]) };
  const chest = slice(1), chestOut = chest[0], chestFront = chest[2];
  const look = rad(pose.k ?? 0), tilt = (v: V) => spin(v, front ? body.front : right, -look);
  const headUp = tilt(chestUp), headOut = perp(front ? tilt(chestOut) : chestOut, headUp);
  const neckUp = unit(add(headUp, chestUp)), neckOut = perp(add(headOut, chestOut), neckUp);
  out.neck = pin(times([neckOut, neckUp, cross(neckUp, neckOut)], restAxes), J.neck, place(out.chest, J.neck));
  let headR = times([headOut, headUp, cross(headUp, headOut)], restAxes);
  out.head = pin(headR, J.head, place(out.neck, J.head));
  // The head rests on the floor instead of going through it.
  for (let k = 0; k < 3; k++) {
    const under = 0.15 - lowest(mesh, out, ["head"]);
    if (under <= 0) break;
    const face = cross(headUp, headOut), lift = about(chestOut, (face[1] > 0 ? -1 : 1) * Math.min(0.5, under / 17));
    headR = times(lift, headR);
    out.neck = pin(times(mixTurn(same, lift, 0.6), out.neck.r), J.neck, place(out.chest, J.neck));
    out.head = pin(headR, J.head, place(out.neck, J.head));
  }
  points.hip = place(out.pelvis, [0, 0, 0]);
  points.neck = place(out.chest, J.neck);
  points.head = place(out.head, [0, J.eyeR[1], J.eyeR[2] - 8]);

  const props = motion.props ?? [];
  const lying = front && Math.abs(pose.l) > 45;
  for (const i of [0, 1] as const) {
    // Leg
    const S = i ? "L" : "R", side = i ? -1 : 1;
    const [Hp, K, A, T] = [J["hip" + S], J["knee" + S], J["ankle" + S], J["toe" + S]];
    const hipAt = place(out.pelvis, Hp), thigh = len(sub(K, Hp)), shin = len(sub(A, K));
    const angle = rad((i ? (pose.u ?? pose.t) : pose.t) ?? 0);
    const restFoot = axes([T[0] - A[0], 0, T[2] - A[2]], [0, -1, 0]);
    const out01 = (i ? pose.m : pose.n) ?? 0;
    const leg = legs[i], roll = front ? 0 : rad(pose.r ?? 0);
    let foot = leg?.foot ?? feet[i], knee: V = foot, ankle: V = foot, kneeTo: V = [1, 0, 0];
    for (let round = 0; round < 3; round++) {
      const line = sub(foot, hipAt);
      kneeTo = front
        ? add(body.front, right, side * Math.min(0.9, 0.12 + Math.abs(dot(line, right)) / 38))
        : leg ? sub(leg.knee, hipAt) : spin(add(unit([-line[1], line[0], 0]), [0, 0, 1], side * (0.16 + 2.6 * out01)), up, roll);
      [knee, ankle] = bend(hipAt, foot, thigh, shin, kneeTo, 1.4);
      knee = [knee[0], Math.max(knee[1], 5.2), knee[2]];
      const down = unit(sub(ankle, knee));
      const planted: V = front ? (lying ? unit(add(body.front, down, 0.6)) : unit([1, 0, side * 0.3])) : unit([Math.cos(angle), -Math.sin(angle), side * 0.14]);
      // A foot in the air points a little away from its shin.
      const ahead = roll ? spin(planted, down, -roll) : leg ? unit(mixV(planted, unit(add(perp(kneeTo, down), down, 0.7)), leg.free)) : planted;
      // The sole is the side away from the shin.
      let sole = front && !lying ? perp([0, -1, 0], ahead) : front ? perp(down, ahead) : unit([-Math.sin(angle), -Math.cos(angle), 0]);
      if (roll) sole = spin(sole, down, -roll);
      if (leg) sole = unit(mixV(sole, down, leg.free));
      sole = perp(sole, ahead);
      // Knees out with the soles together
      if (out01 > 0.6) sole = spin(sole, ahead, side * out01 * rad(78) * clamp(1 - Math.abs(angle)) * (dot(cross(ahead, sole), [0, 0, 1]) > 0 ? 1 : -1));
      const r = times(axes(ahead, sole), flip(restFoot));
      out["foot" + S] = pin(r, A, ankle);
      // Toes stay flat on the floor when the heel is up.
      const joint = place(out["foot" + S], T), press = clamp(-ahead[1]) * ramp(11, 6, joint[1]) * (sole[1] < 0.35 ? 1 : 0);
      out["toe" + S] = pin(times(about(unit(cross(ahead, sole)), -Math.min(1.05, Math.asin(clamp(-ahead[1], 0, 1))) * press), r), T, joint);
      const height = lowest(mesh, out, ["foot" + S, "toe" + S]);
      const chair = props.find((p) => p.kind === "chair" && ankle[0] > p.x - 2 && ankle[0] < p.x + p.width + 2 && ankle[1] > FLOOR - (p.top ?? 120) - 4) as { top?: number } | undefined;
      const over = height - (chair ? FLOOR - (chair.top ?? 120) : 0);
      const change = over < 0.05 ? 0.05 - over : over < 3 ? (over * over) / 3 - over : 0;
      if (Math.abs(change) < 0.05) break;
      foot = add(foot, [0, 1, 0], change);
    }
    const bendTo = perp(kneeTo, unit(sub(ankle, hipAt))), restBend: V = [0, 0, 1];
    const thighDir = unit(sub(K, Hp)), shinDir = unit(sub(A, K));
    const thighR = times(axes(sub(knee, hipAt), bendTo), flip(axes(thighDir, restBend)));
    out["thigh2" + S] = pin(stretch(thighR, thighDir, len(sub(knee, hipAt)) / thigh), Hp, hipAt);
    out["thigh1" + S] = pin(mixTurn(out.pelvis.r, thighR, 0.74), Hp, hipAt);
    out["shin" + S] = pin(stretch(times(axes(sub(ankle, knee), bendTo), flip(axes(shinDir, restBend))), shinDir, len(sub(ankle, knee)) / shin), K, knee);
    Object.assign(points, { ["hip" + S]: hipAt, ["knee" + S]: knee, ["ankle" + S]: ankle, ["toe" + S]: place(out["foot" + S], T), ["shinFront" + S]: bendTo, ["soleDir" + S]: turn(out["foot" + S].r, [0, -1, 0]), ["back" + S]: place(out.chest, [J["arm" + S][0] * 0.78, J["arm" + S][1] - 12, J["arm" + S][2] - 7]) });
  }

  const grips: Solved["grips"] = [], holds: Solved["holds"] = [];
  const flare = motion.flare ?? 0.6;
  for (const i of [0, 1] as const) {
    // Arm
    const S = i ? "L" : "R", side = i ? -1 : 1, outward = scale(chestOut, side);
    const [A, E, W, C] = [J["arm" + S], J["elbow" + S], J["wrist" + S], J["collar" + S]];
    const kind: [Hold, Hold] = [holdOf(motion, from, i), holdOf(motion, to, i)];
    holds[i] = kind;
    const pelvisAxes = times(out.pelvis.r, flip(restAxes)), headAxes = times(headR, flip(restAxes));
    const inBody = (m: M3, x: number, y: number, z: number): V => add(add(scale(m[0], x * side), m[1], y), m[2], z);
    const middle = J["f31" + S], handDir = unit(sub(middle, W)), across = perp(sub(J["f51" + S], J["f21" + S]), handDir);
    let palm = cross(handDir, across);
    if (dot(palm, sub(J["f33" + S], J["f31" + S])) < 0) palm = scale(palm, -1);
    const restHand = flip(axes(handDir, palm)), toHand = (dir: V, palmTo: V) => times(axes(dir, palmTo), restHand);
    const surface = (at: V) => { const chair = props.find((p) => p.kind === "chair" && at[0] > p.x - 6 && at[0] < p.x + p.width + 8 && Math.abs(at[1] - (FLOOR - (p.top ?? 120))) < 10) as { top?: number } | undefined; return chair ? FLOOR - (chair.top ?? 120) : 0; };

    /** Where the wrist goes */
    const goal = (hold: Hold, target: V): V => {
      // Both hands hold the shin of the leg that is pulled in.
      const Leg = hold === "shin" ? (points.kneeR[1] >= points.kneeL[1] ? "R" : "L") : S;
      const knee = points["knee" + Leg], ankle = points["ankle" + Leg], hipAt = points["hip" + S], ahead = points["shinFront" + Leg];
      switch (hold) {
        case "flat": return [target[0], surface(target) + 2.6, target[2]];
        case "head": return add(points.head, inBody(headAxes, 11.6, -1.5, 3.5));
        case "hips": return add(points.hip, inBody(pelvisAxes, figure === "girl" ? 19 : 18.5, 10, 0.5));
        case "back": return add(points.hip, inBody(pelvisAxes, 5, 11, -10));
        case "foot": return add(mixV(ankle, points["toe" + S], 1.25), points["soleDir" + S], -4);
        case "shin": return add(add(mixV(knee, ankle, 0.22), ahead, 7), scale(right, side), 3);
        case "knee": return add(mixV(hipAt, knee, 0.72), perp(ahead, unit(sub(knee, hipAt))), 10);
        default: return target;
      }
    };
    // A hand that leaves the floor lets go of it right away, and only finds it again at the end.
    const loose = (h: Hold) => h === "free" || h === "fist" || h === "grip" || h === "palms", lets = kind[0] === "flat" && loose(kind[1]), finds = kind[1] === "flat" && loose(kind[0]);
    let target = mixV(goal(kind[0], hands[i]), goal(kind[1], hands[i]), lets ? 1 - (1 - clamp(t)) ** 5 : finds ? clamp(t) ** 5 : t);
    // Flat hands are held on the floor above, so a step from one place to another is lifted here.
    if (kind[0] === "flat" && kind[1] === "flat" && !pushes("hands", i)) target = add(target, [0, 1, 0], 0.7 * stepHeight(a.hands[i], b.hands[i]));
    for (let round = 0; round < 3; round++) {

    // The shoulder follows the arm: up when it lifts, forward when it reaches.
    let shoulder = place(out.chest, A);
    const aim = unit(sub(target, shoulder)), lift = clamp(dot(aim, chestUp)) ** 2;
    shoulder = add(add(add(shoulder, chestUp, 0.8 + 6.5 * lift), chestFront, 2.4 * dot(aim, chestFront)), outward, -2.4 * lift);
    const far = len(sub(target, shoulder)), upper = 25, lower = 23.4;
    // The last bit of a long reach comes from the shoulder.
    if (far > upper + lower - 0.5) shoulder = add(shoulder, unit(sub(target, shoulder)), Math.min(5, far - (upper + lower - 0.5)));
    const line = sub(target, shoulder);
    const bends = moment.curve((p) => valueOf(p, i ? "o" : "e")), wide = Math.min(1, motion.flare ?? 1);
    const usual: V = front
      ? scale(add(add(scale(right, side * wide), [0, -0.55 * wide, 0]), body.front, 0.65 * wide - 1), bends)
      : (() => {
          // At a right angle to the arm, in the plane from the chest to the back; toward the hips when the arm points sideways
          const across = scale(cross(unit(line), chestOut), 1 / Math.max(0.35, len(cross(unit(line), chestOut)))), left = 1 - Math.min(1, len(across));
          return add(scale(add(across, chestUp, -left), bends), [0, 0, 1], side * flare);
        })();
    const pole = (hold: Hold): V => (hold === "hips" ? add(outward, body.front, -0.8) : hold === "back" ? add(outward, body.front, -0.5) : hold === "head" ? add(add(outward, chestFront, front ? 0 : 0.5), chestUp, -0.12) : usual);
    const elbowTo = mixV(unit(pole(kind[0])), unit(pole(kind[1])), t);
    let [elbow, wrist] = bend(shoulder, target, upper, lower, elbowTo);
    if (elbow[1] < 3.6) {
      // Turn the elbow away from the floor instead of going through it.
      let low = 0, high = 8;
      for (let k = 0; k < 12; k++) { const middle = (low + high) / 2; [elbow, wrist] = bend(shoulder, target, upper, lower, add(elbowTo, [0, 1, 0], middle)); if (elbow[1] < 3.6) low = middle; else high = middle; }
      elbow = [elbow[0], Math.max(elbow[1], 3.6), elbow[2]];
    }

    const collarAt = place(out.chest, C), collar = sub(A, C), toShoulder = sub(shoulder, collarAt);
    out["collar" + S] = pin(stretch(times(swingTo(unit(turn(out.chest.r, collar)), unit(toShoulder)), out.chest.r), unit(collar), len(toShoulder) / len(collar)), C, collarAt);
    const upperDir = unit(sub(E, A)), foreDir = unit(sub(W, E)), restPole = perp(sub(E, A), unit(sub(W, A)));
    const u = unit(sub(elbow, shoulder)), f = unit(sub(wrist, elbow)), reachLine = unit(sub(wrist, shoulder));
    const corner = sub(elbow, shoulder), hinge = perp(add(perp(elbowTo, reachLine), add(corner, reachLine, -dot(corner, reachLine)), 0.5), reachLine);
    const upperR = times(axes(u, hinge), flip(axes(upperDir, restPole))), foreR = times(axes(f, hinge), flip(axes(foreDir, restPole)));
    const upperLong = len(sub(elbow, shoulder)) / len(sub(E, A)), foreLong = len(sub(wrist, elbow)) / len(sub(W, E));
    const loose = times(swingTo(unit(turn(out.chest.r, upperDir)), u), out.chest.r);
    // Arms turn from about -125 to 235 degrees; keep counting there instead of jumping by a full circle.
    const seen = angleOn(u, turn(loose, restPole), turn(upperR, restPole)), roll = side * seen < -2.18 ? seen + side * 2 * Math.PI : seen;
    out["arm1" + S] = pin(stretch(times(about(u, roll * 0.4), loose), upperDir, upperLong), A, shoulder);
    out["arm2" + S] = pin(stretch(times(about(u, roll * 0.9), loose), upperDir, upperLong), A, shoulder);

    // Hand. A forearm can turn from palms up to palms down, measured from the way the elbow bends.
    const flex = perp(scale(hinge, -1), f), inward = scale(cross(f, flex), -side);
    const palmFor = { in: inward, under: unit(add(flex, inward, 0.25)), over: unit(add(scale(flex, -1), inward, 0.3)) };
    const turned = (hold: Hold): M3 => {
      switch (hold) {
        case "flat": {
          const flatLine: V = [f[0], 0, f[2]], level = ramp(0.78, 0.95, len(flatLine)), ahead: V = front && lying ? unit(add(chestUp, chestFront, 0.4)) : [1, 0, side * 0.12];
          return toHand(perp(mixV(ahead, unit(flatLine), level), [0, 1, 0]), [0, -1, 0]);
        }
        case "wall": return toHand([0.05, 1, side * -0.12], [1, 0, 0]);
        case "head": return toHand(inBody(headAxes, -0.28, 0.42, -0.86), inBody(headAxes, -1, 0, 0.2));
        case "hips": return toHand(inBody(pelvisAxes, -0.42, -0.5, 0.76), inBody(pelvisAxes, -0.85, -0.1, -0.5));
        case "back": return toHand(inBody(pelvisAxes, -1, 0.1, 0), inBody(pelvisAxes, 0, 0, -1));
        case "palms": return toHand(add([0, 1, 0], body.front, 0.35), scale(right, -side));
        case "foot": return toHand(f, points["shinFront" + S]);
        case "shin": return toHand(add(scale(right, -side), sub(points["ankle" + S], points["knee" + S]), 0.006), scale(points["shinFront" + S], -1));
        case "knee": { const thigh = unit(sub(points["knee" + S], points["hip" + S])); return toHand(thigh, scale(perp(points["shinFront" + S], thigh), -1)); }
        default: return toHand(f, palmFor[motion.grip ?? "in"]);
      }
    };
    const handR = mixTurn(turned(kind[0]), kind[0] === kind[1] ? turned(kind[0]) : turned(kind[1]), t);
    const twist = angleOn(f, turn(foreR, across), turn(handR, across));
    out["fore1" + S] = pin(stretch(times(about(f, twist * 0.25), foreR), foreDir, foreLong), E, elbow);
    out["fore2" + S] = pin(stretch(times(about(f, twist * 0.75), foreR), foreDir, foreLong), E, elbow);
    out["hand" + S] = pin(handR, W, wrist);
    const curl = fingers[kind[0]].map((v, k) => rad(mix(v, fingers[kind[1]][k], t)));
    const level = (h: Hold) => (h === "flat" || h === "wall" || h === "palms" ? 1 : 0), spread = mix(level(kind[0]), level(kind[1]), t);
    const knuckles = unit(cross(handDir, palm)), tips = (n: number, k: number) => J[`f${n}${k}${S}`];
    for (let n = 1; n <= 5; n++) {
      let parent = out["hand" + S];
      for (let k = 1; k <= 3; k++) {
        const dir = unit(sub(k < 3 ? tips(n, k + 1) : tips(n, 3), k < 3 ? tips(n, k) : tips(n, 2)));
        const axis = n === 1 ? unit(cross(unit(sub(tips(1, 2), tips(1, 1))), unit(add(palm, across, 0.6)))) : knuckles;
        // On a flat surface the thumb lies beside the hand instead of hanging below it.
        const straight = n === 1 ? mixTurn(same, swingTo(dir, unit(add(perp(dir, palm), palm, -0.12))), spread) : swingTo(dir, perp(dir, palm));
        const bone = pin(times(times(handR, about(axis, curl[k - 1 + (n === 1 ? 3 : 0)])), straight), tips(n, k), place(parent, tips(n, k)));
        out[`f${n}${k}${S}`] = bone;
        parent = bone;
      }
    }
    // Fingers don't go through the floor.
    const under = wrist[1] < 20 ? 0.05 - lowest(mesh, out, fingerBones.map((name) => name + S)) : 0;
    if (under > 0.05 && round < 2) { target = add(target, [0, 1, 0], under); continue; }
    const holding = (h: Hold) => (h === "grip" ? 1 : 0);
    grips[i] = { at: add(place(out["hand" + S], middle), turn(handR, palm), 2.3), axis: unit(turn(handR, across)), on: mix(holding(kind[0]), holding(kind[1]), t) };
    Object.assign(points, { ["shoulder" + S]: shoulder, ["elbow" + S]: elbow, ["wrist" + S]: wrist, ["goal" + S]: target, ["fingers" + S]: place(out["f33" + S], tips(3, 3)), ["palm" + S]: turn(handR, palm), ["palmAt" + S]: add(place(out["hand" + S], mixV(W, middle, 0.85)), turn(handR, palm), 1.6), ["handDir" + S]: turn(handR, handDir) });
    break;
    }
  }
  if (J.tail) {
    // The ponytail hangs down, away from the head and never through the floor or a chair.
    const root = place(out.head, J.tail), down = turn(headR, [0, -1, 0]);
    let way = unit(add(mixV([0, -1, 0], down, 0.25), turn(headR, [0, 0, -1]), 0.18));
    const seat = props.find((p) => p.kind === "chair" && root[0] > p.x - 8 && root[0] < p.x + p.width + 8 && root[1] > FLOOR - (p.top ?? 120)) as { top?: number } | undefined;
    const ground = 2.5 + (seat ? FLOOR - (seat.top ?? 120) : 0);
    if (root[1] + way[1] * 24 < ground) {
      const y = clamp((ground - root[1]) / 24, -1, 1), crown = turn(headR, [0, 1, 0]);
      way = add(scale(unit([way[0] + crown[0] * 0.6, 0, way[2] + crown[2] * 0.6]), Math.sqrt(1 - y * y)), [0, y, 0]);
    }
    out.tail = pin(times(swingTo(down, way), headR), J.tail, root);
  } else out.tail = out.head;

  const bones = new Float32Array(BONES.length * 12);
  BONES.forEach((name, n) => { const bone = out[name]; for (let row = 0; row < 3; row++) bones.set([bone.r[0][row], bone.r[1][row], bone.r[2][row], bone.t[row]], n * 12 + row * 4); });
  return { bones, grips, points, holds };
}

/** Where a point of the body is, with the bones of `solve` */
export function moved(mesh: Mesh, bones: Float32Array, i: number): V {
  const p = pointOf(mesh, i), sum: V = [0, 0, 0];
  for (let k = 0; k < 4; k++) {
    const w = mesh.weight[i * 4 + k] / 255;
    if (!w) continue;
    const at = mesh.bone[i * 4 + k] * 12;
    for (const row of [0, 1, 2]) sum[row] += w * (bones[at + row * 4] * p[0] + bones[at + row * 4 + 1] * p[1] + bones[at + row * 4 + 2] * p[2] + bones[at + row * 4 + 3]);
  }
  return sum;
}

export type Camera = { yaw: number; tilt: number };
export const cameraOf = (motion: Motion): Camera => ({ yaw: rad(motion.yaw ?? (isFront(motion) ? 74 : 30)), tilt: rad(motion.tilt ?? 9) });
/** From space to the picture */
export function project({ yaw, tilt }: Camera, [x, y, z]: V): [number, number] {
  const depth = (x - 100) * Math.sin(yaw) + z * Math.cos(yaw);
  return [100 + (x - 100) * Math.cos(yaw) - z * Math.sin(yaw), FLOOR - y * Math.cos(tilt) + depth * Math.sin(tilt)];
}

const boxes = new WeakMap<Motion, [number, number, number, number]>();
/** The part of the picture that the whole movement needs: x, y, width, height */
export function pictureBox(mesh: Mesh, motion: Motion): [number, number, number, number] {
  const known = boxes.get(motion);
  if (known) return known;
  const camera = cameraOf(motion), list: [number, number][] = [];
  const steps = motion.frames.length * 3;
  for (let i = 0; i < steps; i++) {
    const { points: p } = solve(mesh, motion, (i / steps) * motion.seconds);
    for (const name of ["hip", "elbowR", "elbowL", "wristR", "wristL", "fingersR", "fingersL", "kneeR", "kneeL", "ankleR", "ankleL", "toeR", "toeL"]) list.push(project(camera, p[name]));
    const [x, y] = project(camera, p.head);
    list.push([x - 7, y - 9], [x + 7, y + 7]);
  }
  for (const prop of (motion.props ?? []) as Prop[]) {
    if (prop.kind === "chair") for (const x of [prop.x, prop.x + prop.width]) list.push(project(camera, [x, FLOOR - (prop.top ?? 120), 17]), project(camera, [x, 0, 17]));
    if (prop.kind === "wall") list.push(project(camera, [prop.x, 57, 0]));
  }
  const xs = list.map((p) => p[0]), ys = list.map((p) => p[1]);
  const left = Math.min(...xs) - 10, right = Math.max(...xs) + 10, top = Math.min(...ys) - 9, bottom = Math.max(FLOOR + 4, Math.max(...ys) + 7);
  const width = Math.max(right - left, 110), height = Math.max(bottom - top, 84);
  const box: [number, number, number, number] = [(left + right - width) / 2, bottom - height, width, height];
  boxes.set(motion, box);
  return box;
}
