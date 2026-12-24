/**
 * Draws the exercise figures from a small 3D skeleton. A pose says where the hips, hands and feet are
 * and how the body leans; elbows and knees are worked out in 3D, so an arm can point toward or away
 * from the viewer and still keeps its length. Pure functions that return SVG paths (server and browser).
 *
 * The picture is 200 x 170, with the floor at y = 157. A pose is written as a flat picture:
 * side view = the figure faces right, front view = it faces the viewer. The third number of a point is
 * what the flat picture can't show: how far out to the side (side view) or toward the viewer (front view).
 * Lean: 0 = upright, 90 = face down (head on the right), -90 = on the back (head on the left).
 */

export type Figure = "boy" | "girl";
export type Point = [number, number] | [number, number, number];
type V = [number, number, number];

export type Pose = {
  /** Hips */
  h: Point;
  /** Lean of the upper body, in degrees */
  l: number;
  /** Extra turn of the head, in degrees */
  k?: number;
  /** How much the back is rounded (+) or arched (-), in degrees */
  c?: number;
  /** Twist of the chest, in degrees: + = the near shoulder comes forward */
  w?: number;
  /** Near hand (front view: the hand on the left) */
  a: Point;
  /** Far hand (front view: the hand on the right). Same as `a` when left out. */
  b?: Point;
  /** Near foot (front view: left foot) */
  f: Point;
  /** Far foot (front view: right foot). Same as `f` when left out. */
  g?: Point;
  /** Turn of the near and far foot, in degrees (side view only) */
  t?: number;
  u?: number;
  /** Which way the near and far elbow bend: 1 = backward (usual), -1 = forward */
  e?: 1 | -1;
  o?: 1 | -1;
};

export type Prop =
  | { kind: "chair"; x: number; width: number; top?: number }
  | { kind: "wall"; x: number }
  | { kind: "dumbbell"; hands?: "both" | "near" }
  | { kind: "band"; to: "feet" | "hands" | "ankles" | Point };

export type Muscle =
  | "neck" | "shoulders" | "chest" | "biceps" | "triceps" | "upper-back" | "lower-back"
  | "abs" | "waist" | "glutes" | "hips" | "quads" | "hamstrings" | "inner-thighs" | "calves";

export type Motion = {
  frames: Pose[];
  seconds: number;
  view?: "side" | "front";
  props?: Prop[];
  /** The muscles to color */
  muscles?: Muscle[];
  /** How far the elbows point outward: 0 = straight back, 1 = halfway, 3 = to the sides */
  flare?: number;
  /** Turn of the camera, in degrees */
  yaw?: number;
};

export type ShapeColor =
  | "skin" | "skin-far" | "hair" | "shoe" | "shoe-far" | "face"
  | "top" | "top-far" | "bottom" | "bottom-far" | "prop" | "prop-dark" | "band" | "wall" | "shadow" | "muscle" | "muscle-far";

export type Shape = { d: string; color: ShapeColor; line?: number };

const THIGH = 36, SHIN = 35, UPPER_ARM = 25, FOREARM = 24, FLOOR = 157;
const rad = (d: number) => (d * Math.PI) / 180;
const n = (v: number) => (Math.round(v * 10) / 10).toString();
const add = (a: V, b: V, s = 1): V => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
const sub = (a: V, b: V): V => add(a, b, -1);
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a: V) => Math.hypot(a[0], a[1], a[2]);
const unit = (a: V): V => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const mixV = (a: V, b: V, t: number): V => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const scale = (a: V, s: number): V => [a[0] * s, a[1] * s, a[2] * s];
/** Turns `v` around the axis `k` (length 1) */
const spin = (v: V, k: V, angle: number): V => {
  const c = Math.cos(angle), s = Math.sin(angle);
  return add(add([v[0] * c, v[1] * c, v[2] * c], cross(k, v), s), k, dot(k, v) * (1 - c));
};

type Build = {
  shoulder: number; hip: number; neck: number;
  /** Cross sections of the body from bottom to top: height on the spine (0-1), half width, half depth, shift forward */
  body: [number, number, number, number][];
  upperArm: number[]; forearm: number[]; thigh: number[]; shin: number[];
};
const builds: Record<Figure, Build> = {
  boy: {
    shoulder: 16, hip: 7, neck: 4.9,
    body: [[-0.1, 11, 8, -0.5], [0.04, 14.2, 9.8, -0.8], [0.22, 13, 9, 0], [0.4, 12, 8.2, 0.4], [0.62, 14.6, 9.6, 0.8], [0.8, 16.6, 10, 0.8], [0.92, 16, 7.6, 0], [1.0, 9.5, 5.5, -0.6]],
    upperArm: [6.3, 6.1, 5.4, 4.6], forearm: [4.6, 5.1, 4.2, 3], thigh: [8.4, 8.9, 7.8, 6], shin: [6, 6.3, 5, 3.5],
  },
  girl: {
    shoulder: 14, hip: 7.4, neck: 4,
    body: [[-0.12, 12, 8.6, -1], [0.02, 14.8, 10, -1.4], [0.2, 12.2, 8.6, -0.5], [0.42, 9.6, 7, 0.2], [0.62, 11.4, 8.4, 1.2], [0.76, 12.6, 9.6, 1.9], [0.9, 12.8, 6.8, 0.2], [1.0, 7.6, 4.8, -0.6]],
    upperArm: [5.6, 5.3, 4.7, 4], forearm: [4, 4.3, 3.6, 2.6], thigh: [8.4, 8.9, 7.4, 5.6], shin: [5.6, 5.9, 4.6, 3.2],
  },
};

type Body = {
  hip: V; up: V; front: V; out: V;
  hands: [V, V]; feet: [V, V];
};

const isFront = (motion: Motion) => motion.view === "front";
const lower = (pose: Pose) => (Math.abs(pose.l) < 45 ? Math.max(0, pose.h[1] - 82) : 0);

/** From the flat pose to a body in space: x = forward (side view) , y = down, z = toward the viewer. */
function place(motion: Motion, figure: Figure, pose: Pose): Body {
  const build = builds[figure];
  const l = rad(pose.l);
  const s = Math.sin(l), c = Math.cos(l);
  if (isFront(motion)) {
    const at = (p: Point, depth: number): V => [100 + (p[2] ?? depth), p[1], 100 - p[0]];
    // In a squat the hips go back and the chest leans forward a little.
    const drop = lower(pose);
    const lean = rad(Math.min(26, drop * 0.75));
    const flatUp: V = [0, -c, -s];
    const up = unit(add([0, flatUp[1] * Math.cos(lean), flatUp[2] * Math.cos(lean)], [1, 0, 0], Math.sin(lean)));
    const out: V = [0, -s, c];
    const hip = at(pose.h, -Math.min(17, drop * 0.55));
    const neck = add(hip, up, 46);
    // Hands drawn over the body are in front of it.
    const hand = (p: Point): V => {
      const y = p[1], side = Math.abs(p[0] - (100 - neck[2]));
      const inside = side < 17 && y > neck[1] - 14 && y < hip[1] + 6;
      return at(p, inside ? neck[0] - 100 + 17 : neck[0] - 100 + 3);
    };
    const hands: [V, V] = [hand(pose.a), hand(pose.b ?? pose.a)];
    // Hands together in front of the chest: the fingers meet, the wrists don't.
    if (hands[0][2] - hands[1][2] < 20 && Math.abs(hands[0][1] - hands[1][1]) < 4 && !pose.a[2] && Math.abs(hands[0][2] + hands[1][2] - 2 * neck[2]) < 18) {
      const middle = (hands[0][2] + hands[1][2]) / 2;
      hands[0] = [neck[0] + 24, hands[0][1], middle + 9];
      hands[1] = [neck[0] + 24, hands[1][1], middle - 9];
    }
    return { hip, up, out, front: unit(cross(out, up)), hands, feet: [at(pose.f, 0), at(pose.g ?? pose.f, 0)] };
  }
  const at = (p: Point, side: number): V => [p[0], p[1], p[2] ?? side];
  const hands = build.shoulder + 1.5;
  const feet = build.hip + 1;
  const far = (p: Point, side: number): V => [p[0], p[1], p[2] === undefined ? -side : -p[2]];
  return {
    hip: at(pose.h, 0),
    up: [s, -c, 0], front: [c, s, 0], out: [0, 0, 1],
    hands: [at(pose.a, hands), far(pose.b ?? pose.a, hands)],
    feet: [at(pose.f, feet), far(pose.g ?? pose.f, feet)],
  };
}

/** A pose, or a moment on the way from one pose to the next */
type Moment = Pose & { from?: [Pose, Pose, number] };

/** The pose at a moment of the movement (`time` in seconds), easing in and out of each pose. */
export function poseAt(motion: Motion, time: number): Moment {
  const { frames, seconds } = motion;
  if (frames.length === 1) return frames[0];
  const place = ((time / seconds) % 1) * frames.length;
  const index = Math.floor(place);
  // A short pause at each pose makes slow movements easier to read; quick ones never stop.
  const pause = seconds / frames.length > 0.8 ? 0.12 : 0;
  const part = Math.min(1, Math.max(0, (place - index - pause) / (1 - 2 * pause)));
  const from = frames[index], to = frames[(index + 1) % frames.length];
  return { ...from, from: [from, to, part * part * (3 - 2 * part)] };
}

/** Moves a hand or foot between two poses on a curve around its shoulder or hip, so straight stays straight. */
function swing(from: V, to: V, roots: [V, V, V], t: number, front: V): V {
  const straight = mixV(from, to, t);
  const distance = len(sub(to, from));
  if (distance < 6) return straight;
  if (from[1] > 136 && to[1] > 136) return add(straight, [0, -1, 0], Math.min(9, distance / 5) * Math.sin(Math.PI * t));
  const a = sub(from, roots[0]), b = sub(to, roots[1]);
  const ua = unit(a), ub = unit(b);
  let angle = Math.acos(Math.max(-1, Math.min(1, dot(ua, ub))));
  if (angle < 0.02) return straight;
  let axis = cross(ua, ub);
  if (len(axis) < 0.05) axis = cross(ua, front);
  axis = unit(axis);
  if (angle > 1.75 && dot(spin(ua, axis, angle / 2), front) < 0) angle -= 2 * Math.PI;
  return add(roots[2], spin(ua, axis, angle * t), mix(len(a), len(b), t));
}

const smooth = (from: Pose, to: Pose, t: number): Pose => {
  const mixP = (a: Point, b: Point): Point => [mix(a[0], b[0], t), mix(a[1], b[1], t), ...(a[2] !== undefined || b[2] !== undefined ? [mix(a[2] ?? 0, b[2] ?? 0, t)] : [])] as Point;
  const at = (key: "l" | "k" | "c" | "w" | "t") => mix(from[key] ?? 0, to[key] ?? 0, t);
  return {
    ...from, h: mixP(from.h, to.h), l: at("l"), k: at("k"), c: at("c"), w: at("w"), t: at("t"),
    u: mix(from.u ?? from.t ?? 0, to.u ?? to.t ?? 0, t),
    e: t < 0.5 ? from.e : to.e,
    o: t < 0.5 ? (from.o ?? from.e) : (to.o ?? to.e),
  };
};

/** The joint between two bones, and where the end really lands. */
function bend(from: V, to: V, first: number, second: number, toward: V): [V, V] {
  const line = sub(to, from);
  const distance = len(line) || 1;
  const reach = Math.max(Math.min(distance, first + second - 0.2), Math.abs(first - second) + 0.3);
  const u = unit(line);
  const middle = (first * first - second * second + reach * reach) / (2 * reach);
  const out = Math.sqrt(Math.max(0, first * first - middle * middle));
  let side = add(toward, u, -dot(toward, u));
  if (len(side) < 0.05) side = add([0, 0, 1], u, -u[2]);
  return [add(add(from, u, middle), unit(side), out), add(from, u, reach)];
}

type Camera = { point: (v: V) => [number, number]; depth: (v: V) => number; to: V };
function camera(motion: Motion): Camera {
  const yaw = rad(motion.yaw ?? (isFront(motion) ? 74 : 30));
  const tilt = rad(9);
  const c = Math.cos(yaw), s = Math.sin(yaw), ct = Math.cos(tilt), st = Math.sin(tilt);
  const depth = (v: V) => (v[0] - 100) * s + v[2] * c;
  return {
    point: (v) => [100 + (v[0] - 100) * c - v[2] * s, FLOOR - (FLOOR - v[1]) * ct + depth(v) * st],
    depth: (v) => depth(v) * ct + (FLOOR - v[1]) * st,
    to: [s * ct, -st, c * ct],
  };
}

type Ball = [V, number];

/** Every shape of the picture, back to front. The number stays the same for one exercise, the order can change. */
export const drawPose = (motion: Motion, figure: Figure, pose: Moment): Shape[] => draw(motion, figure, pose).shapes;

function draw(motion: Motion, figure: Figure, input: Moment): { shapes: Shape[]; spots: P[] } {
  const build = builds[figure];
  const girl = figure === "girl";
  const view = camera(motion);
  let pose: Pose = input;
  let body: Body;
  if (input.from) {
    const [from, to, t] = input.from;
    pose = smooth(from, to, t);
    body = place(motion, figure, pose);
    const [a, b] = [place(motion, figure, from), place(motion, figure, to)];
    const roots = (height: number, side: number): [V, V, V] => [a, b, body].map((x) => add(add(x.hip, x.up, height), x.out, side)) as [V, V, V];
    body.hands = [0, 1].map((i) => swing(a.hands[i], b.hands[i], roots(44, i ? -build.shoulder : build.shoulder), t, body.front)) as [V, V];
    body.feet = [0, 1].map((i) => swing(a.feet[i], b.feet[i], roots(0, i ? -build.hip : build.hip), t, body.front)) as [V, V];
  } else body = place(motion, figure, pose);

  const { hip, up, front, out } = body;
  // The spine: a curve from the hips to the neck.
  const curve = rad(pose.c ?? 0);
  const hipUp = spin(up, out, -curve / 2);
  const chestUp = spin(up, out, curve / 2);
  const neck = add(hip, up, girl ? 45 : 47);
  const bow = add(hip, hipUp, 23);
  const spine = (t: number): V => {
    if (t <= 0) return add(hip, hipUp, t * 46);
    return add(add([hip[0] * (1 - t) ** 2, hip[1] * (1 - t) ** 2, hip[2] * (1 - t) ** 2], bow, 2 * t * (1 - t)), neck, t * t);
  };
  const twist = -rad(pose.w ?? 0);
  const turned = (v: V, t: number) => spin(v, up, twist * Math.max(0, Math.min(1, (t - 0.1) / 0.7)));
  const sections = build.body.map(([t, wide, deep, shift]) => {
    const o = turned(out, t);
    const along = unit(mixV(hipUp, chestUp, Math.max(0, Math.min(1, t))));
    const f = turned(unit(cross(out, along)), t);
    const center = add(spine(t), f, shift);
    return Array.from({ length: 14 }, (_, i) => {
      const angle = (i / 14) * 2 * Math.PI;
      return view.point(add(add(center, o, Math.cos(angle) * wide), f, Math.sin(angle) * deep));
    });
  });
  const chestOut = turned(out, 1), chestFront = turned(front, 1);

  // Arms and legs
  const flare = motion.flare ?? 0.6;
  const size = girl ? 0.8 : 1;
  const bones = ([1, -1] as const).map((side, i) => {
    let shoulder = add(add(hip, up, girl ? 41 : 42.5), chestOut, build.shoulder * side);
    const reach = unit(sub(body.hands[i], shoulder));
    // The shoulder follows the arm a little: up when it lifts, forward when it reaches.
    shoulder = add(add(shoulder, up, 4.5 * Math.max(0, dot(reach, up))), chestFront, 3 * dot(reach, chestFront));
    const turn = (i ? (pose.o ?? pose.e) : pose.e) ?? 1;
    let elbowTo: V;
    if (isFront(motion)) {
      elbowTo = add(add([0, 0, 0], out, side), add([0, 0.55, 0], front, -0.35));
      if (turn < 0) elbowTo = add([0, 0, 0], elbowTo, -1);
    } else {
      const along = sub(body.hands[i], shoulder);
      elbowTo = add(unit([-along[1] * turn, along[0] * turn, 0]), [0, 0, 1], side * flare);
    }
    const [elbow, hand] = bend(shoulder, body.hands[i], UPPER_ARM, FOREARM, elbowTo);
    const hipJoint = add(hip, out, build.hip * side);
    let kneeTo: V;
    if (isFront(motion)) kneeTo = add(front, out, side * Math.min(0.9, 0.12 + Math.abs(dot(sub(body.feet[i], hipJoint), out)) / 38));
    else {
      const along = sub(body.feet[i], hipJoint);
      kneeTo = add(unit([along[1], -along[0], 0]), [0, 0, 1], side * 0.16);
    }
    const [knee, ankle] = bend(hipJoint, body.feet[i], THIGH, SHIN, kneeTo);
    const lift = (v: V, r: number): V => [v[0], Math.min(v[1], FLOOR - r), v[2]];
    return { side, shoulder, elbow: lift(elbow, 4), hand, hipJoint, knee: lift(knee, 5), ankle, elbowTo, kneeTo };
  });

  /** The outline of balls joined to each other: every pair is a rounded, tapered piece */
  const chain = (balls: Ball[]): string => balls.slice(1).map((ball, i) => piece(view.point(balls[i][0]), balls[i][1], view.point(ball[0]), ball[1])).join("");
  const limb = (from: V, to: V, radii: number[], end = 1): Ball[] => {
    const list: Ball[] = [];
    for (let i = 0; i < radii.length; i++) {
      const t = i / (radii.length - 1);
      if (t > end) {
        const last = (i - 1) / (radii.length - 1);
        list.push([mixV(from, to, end), mix(radii[i - 1], radii[i], (end - last) / (t - last))]);
        break;
      }
      list.push([mixV(from, to, t), radii[i]]);
    }
    return list;
  };
  const works = (muscle: Muscle) => motion.muscles?.includes(muscle) ?? false;
  /** A muscle on a bone: `side` is where on the limb it lies, `reach` how far from the middle */
  const strip = (from: V, to: V, side: V, reach: number, spots: [number, number][]): string => {
    const u = unit(sub(to, from));
    const off = unit(add(side, u, -dot(side, u)));
    return dot(off, view.to) < -0.75 ? "" : chain(spots.map(([t, r]) => [add(mixV(from, to, t), off, reach), r]));
  };
  const parts: { depth: number; shapes: Shape[] }[] = [];
  const props = motion.props ?? [];
  const holds = props.some((p) => p.kind === "dumbbell" || (p.kind === "band" && p.to !== "ankles"));
  const middle = view.depth(spine(0.5));

  bones.forEach(({ side, shoulder, elbow, hand, hipJoint, knee, ankle, elbowTo, kneeTo }, i) => {
    const isFar = !isFront(motion) && side * Math.cos(rad(motion.yaw ?? 0)) < 0;
    const muscle: ShapeColor = isFar ? "muscle-far" : "muscle";
    const skin: ShapeColor = isFar ? "skin-far" : "skin";
    const cloth: ShapeColor = isFar ? "bottom-far" : "bottom";
    const armDepth = view.depth(mixV(shoulder, elbow, 0.6));
    parts.push({
      depth: armDepth,
      shapes: [
        { d: chain(limb(shoulder, elbow, build.upperArm)), color: skin },
        girl ? { d: chain([[shoulder, 5.4], [add(shoulder, chestOut, -side * 5), 5.6]]), color: isFar ? "top-far" : "top" }
          : { d: chain(limb(shoulder, elbow, build.upperArm.map((r) => r + 0.9), 0.56)), color: isFar ? "top-far" : "top" },
        {
          d:
            (works("biceps") ? strip(shoulder, elbow, scale(elbowTo, -1), size * 2.3, [[0.3, 2 * size], [0.5, 4 * size], [0.72, 3.6 * size], [0.94, 1.6 * size]]) : "") +
            (works("triceps") ? strip(shoulder, elbow, elbowTo, size * 2.3, [[0.2, 2 * size], [0.42, 4 * size], [0.66, 3.4 * size], [0.92, 1.5 * size]]) : "") +
            (works("shoulders") ? chain([[add(shoulder, chestOut, side * 0.8), build.upperArm[0] - 0.4], [mixV(shoulder, elbow, 0.2), 5.6 * size], [mixV(shoulder, elbow, 0.44), 2.2 * size]]) : ""),
          color: muscle,
        },
      ],
    });
    // Hands: flat on the floor or wall, closed around a weight, otherwise loose in line with the arm.
    const reach = unit(sub(hand, elbow));
    let fingers: V = reach;
    const onFloor = hand[1] > 144;
    if (onFloor) fingers = unit([isFront(motion) ? 0.9 : Math.abs(pose.l) > 90 || pose.l > 0 ? 1 : -1, 0.12, side * 0.2]);
    const wall = props.find((p) => p.kind === "wall");
    if (wall && Math.abs(hand[0] - wall.x) < 8) fingers = [0.1, -1, 0];
    const palm = add(hand, reach, onFloor ? 1 : 3);
    const thumb = add(palm, unit(add(chestFront, up, 0.4)), 3.6);
    const handBalls: Ball[] = holds
      ? [[hand, build.forearm[3]], [add(hand, reach, 3.5), 4.3]]
      : [[hand, build.forearm[3]], [palm, 3.4], [add(palm, fingers, 5), 2.6], [add(palm, fingers, 8.5), 1.7]];
    parts.push({
      depth: view.depth(mixV(elbow, hand, 0.55)) + 1,
      shapes: [
        { d: chain(limb(elbow, hand, build.forearm)) + chain(handBalls) + (holds || onFloor ? "" : chain([[hand, 2.2], [thumb, 1.6]])), color: skin },
      ],
    });
    const raised = dot(unit(sub(knee, hipJoint)), up) > 0.2;
    const thighDepth = raised ? view.depth(mixV(hipJoint, knee, 0.55)) : Math.min(view.depth(mixV(hipJoint, knee, 0.55)), middle - 0.1 + side * 0.01);
    parts.push({
      depth: thighDepth,
      shapes: [
        { d: chain(limb(hipJoint, knee, build.thigh)), color: girl ? cloth : skin },
        { d: girl ? "" : chain(limb(hipJoint, knee, build.thigh.map((r) => r + 0.9), 0.62)), color: cloth },
        {
          d:
            (works("quads") ? strip(hipJoint, knee, kneeTo, 2.8, [[0.14, 3], [0.38, 5.8], [0.66, 5], [0.92, 2.6]]) : "") +
            (works("hamstrings") ? strip(hipJoint, knee, scale(kneeTo, -1), 2.8, [[0.2, 3], [0.42, 5.4], [0.68, 4.4], [0.94, 2.2]]) : "") +
            (works("inner-thighs") ? strip(hipJoint, knee, scale(out, -side), 3.4, [[0.08, 3.6], [0.36, 4.8], [0.66, 3.4], [0.88, 1.8]]) : ""),
          color: muscle,
        },
      ],
    });
    const turn = rad((i ? (pose.u ?? pose.t) : pose.t) ?? 0);
    const lying = isFront(motion) && Math.abs(pose.l) > 45;
    const ahead: V = isFront(motion)
      ? (lying ? unit(add(front, unit(sub(ankle, knee)), 0.6)) : unit([1, 0, side * 0.38]))
      : unit([Math.cos(turn), Math.sin(turn), side * 0.16]);
    const down = unit(sub(ankle, knee));
    let sole = add(down, ahead, -dot(down, ahead));
    if (len(sole) < 0.2) sole = [0, 1, 0];
    sole = unit(sole);
    const heel = add(add(ankle, ahead, -2.6), sole, 2.6);
    const toe = add(add(ankle, ahead, 12.5), sole, 3.8);
    const calf = mixV(knee, ankle, 0.3);
    parts.push({
      depth: view.depth(mixV(knee, ankle, 0.5)) + 0.5,
      shapes: [
        { d: chain([[knee, build.shin[0]], [calf, build.shin[1]], [mixV(knee, ankle, 0.6), build.shin[2]], [ankle, build.shin[3]]]), color: girl ? cloth : skin },
        { d: works("calves") ? strip(knee, ankle, scale(kneeTo, -1), 1.7, [[0.1, 2.4], [0.28, 4.4], [0.5, 3.2], [0.72, 1.4]]) : "", color: muscle },
        { d: chain([[add(ankle, down, -1.5), 3.9], [heel, 3.9], [toe, 2.7]]) + chain([[ankle, 3.7], [toe, 2.7]]), color: isFar ? "shoe-far" : "shoe" },
      ],
    });
  });

  // Body
  const ring = (from: number, to: number) => {
    let d = "";
    for (let i = from; i < to; i++) d += outline([...sections[i], ...sections[i + 1]]);
    return d;
  };
  /** The muscles of the chest, stomach and back */
  const trunk = () => {
    const spot = (t: number, o: number, f: number) => add(add(spine(t), turned(out, t), o), turned(front, t), f);
    const ahead = dot(chestFront, view.to);
    const wide = girl ? 0.82 : 1;
    let d = "";
    for (const side of [1, -1]) {
      if (works("chest") && ahead > -0.3) d += chain([[spot(0.8, 3.6 * side * wide, 5.4), 4.2 * wide], [spot(0.77, 9 * side * wide, 4.2), 4.8 * wide]]) + chain([[spot(0.7, 4.2 * side * wide, 6), 4.2 * wide], [spot(0.77, 9 * side * wide, 4.2), 4.8 * wide]]);
      if (works("abs") && ahead > -0.3) d += chain([[spot(0.58, 3.7 * side * wide, 5.4 * wide), 3.1 * wide], [spot(0.42, 3.8 * side * wide, 5.6 * wide), 3.4 * wide], [spot(0.2, 3.4 * side * wide, 5.4 * wide), 2.6 * wide]]);
      if (works("waist") && dot(turned(out, 0.3), view.to) * side > -0.2) d += chain([[spot(0.52, 9 * side * wide, 1.5), 2.6], [spot(0.36, 8.4 * side * wide, 1.8), 3.4], [spot(0.18, 9 * side * wide, 1.5), 2.6]]);
      if (works("upper-back") && ahead < 0.3) d += chain([[spot(0.92, 5 * side * wide, -3.4), 3.8], [spot(0.76, 8 * side * wide, -4), 4.6 * wide], [spot(0.5, 5 * side * wide, -3.6), 3]]);
      if (works("lower-back") && ahead < 0.3) d += chain([[spot(0.5, 3.4 * side, -4.4), 2.4], [spot(0.3, 3.6 * side, -4.6), 3], [spot(0.12, 3.4 * side, -5), 2.4]]);
    }
    return d;
  };
  const glutes = bones.map(({ hipJoint, side }): Ball => [add(add(hipJoint, front, -2.5), out, -side * 1.5), girl ? 9.4 : 8.6]);
  parts.push({
    depth: middle,
    shapes: [
      { d: ring(0, 2) + chain(glutes), color: "bottom" },
      { d: ring(1, 7), color: "top" },
      { d: trunk(), color: "muscle" },
    ],
  });
  if (works("hips")) {
    const seen = bones.filter(({ side }) => dot(out, view.to) * side > -0.4);
    parts.push({
      depth: Math.max(...seen.map((b) => view.depth(mixV(b.hipJoint, b.knee, 0.55))), middle) + 0.05,
      shapes: [{ d: seen.map(({ hipJoint, knee, side }) => chain([[add(add(hipJoint, up, 4), out, side * 4), 3.8], [add(mixV(hipJoint, knee, 0.12), out, side * 3.6), 5], [add(mixV(hipJoint, knee, 0.34), out, side * 3.4), 2.6]])).join(""), color: "muscle" }],
    });
  }
  if (works("glutes")) {
    const seen = bones.filter(({ side }) => dot(unit(add(scale(front, -1), out, side * 0.6)), view.to) > -0.35);
    parts.push({
      depth: Math.max(middle, ...seen.map((b) => Math.min(view.depth(mixV(b.hipJoint, b.knee, 0.55)), middle + 6))) + 0.05,
      shapes: [{ d: seen.map(({ hipJoint, knee, side }) => chain([[add(add(add(hipJoint, front, -4.2), up, 3), out, side * 1.5), 5.6], [add(add(mixV(hipJoint, knee, 0.06), front, -3.6), out, side), 6]])).join(""), color: "muscle" }],
    });
  }

  // Head
  const look = rad(pose.k ?? 0);
  const headUp = isFront(motion) ? spin(chestUp, front, look) : spin(chestUp, out, look);
  const headOut = isFront(motion) ? spin(chestOut, front, look) : chestOut;
  const face = unit(cross(headOut, headUp));
  const head = add(add(neck, headUp, 18), face, 1.5);
  const at = (f: number, u: number, o = 0) => add(add(add(head, face, f), headUp, u), headOut, o);
  const facing = dot(face, view.to);
  const headShapes: Shape[] = [];
  const skull = chain([[at(0.4, 1.2), 8.7], [at(1.8, -4.8), 6.3]]) + chain([[at(8, -0.4), 1.5], [at(9.4, -2.2), 1.4]]);
  // Hair: a cap behind the face, a fringe over it, and the side of the head that is turned to the viewer.
  const cap = chain([[at(-2.4, 2.4), girl ? 10 : 9.5], [at(-2.8, girl ? 0 : -0.5), girl ? 9.6 : 8.4]]) + chain([[at(1, 3.8), 8.6], [at(-2.4, 2.4), 9.5]]);
  const seen = ([1, -1] as const).filter((side) => dot(headOut, view.to) * side > 0.45);
  const fringe = (girl ? chain([[at(4.8, 8.6, 0.5), 2.6], [at(3.4, 4.6, 7.2), 2]]) + chain([[at(3.4, 4.6, 7.2), 2], [at(1, -1, 8.6), 1.3]]) + chain([[at(4.8, 8.6, 0.5), 2.6], [at(3.4, 4.6, -7.2), 2]]) + chain([[at(3.4, 4.6, -7.2), 2], [at(1, -1, -8.6), 1.3]]) + chain([[at(2, 8.4, 3), 3.4], [at(2, 8.4, -3), 3.4]]) : chain([[at(4.6, 7.7, 4.2), 3.1], [at(4.6, 7.7, -4.2), 3.1]])) + chain([[at(4.6, 7.7, 0), 3.3], [at(-1, 8.6, 0), 3.4]]) +
    seen.map((side) => chain([[at(3.4, 7.4, 2.4 * side), 3.8], [at(-1.2, 5.4, 3 * side), 6.4]]) + chain([[at(4.8, 7.4, 3.6 * side), 3.1], [at(-1.2, 4.6, 4.6 * side), 6]]) + chain([[at(-1.2, 4.6, 4.6 * side), 6], [at(-5, girl ? 1 : -1, 3.4 * side), 5.6]]) +
      (girl ? chain([[at(1.4, 4, 6.4 * side), 2.6], [at(0.6, -2.4, 7.4 * side), 1.1]]) : chain([[at(0.4, 3, 6.8 * side), 2], [at(0, -1.4, 7.4 * side), 1.5]]))).join("");
  const eye = (side: number) => {
    const spot = at(7.9, 0.2, 3.3 * side);
    const visible = dot(unit(sub(spot, at(0, 0.8))), view.to) > 0.1;
    return visible ? chain([[spot, 0.95], [add(spot, headUp, -0.8), 0.95]]) + chain([[at(8.2, 3.5, 2 * side), 0.5], [at(7.2, 3.2, 4.8 * side), 0.4]]) : "";
  };
  const ears = ([1, -1] as const).map((side) => (dot(headOut, view.to) * side > -0.35 ? chain([[at(-0.6, -0.2, 8.5 * side), 1.8], [at(-0.2, -2.2, 8.1 * side), 1.3]]) : ""));
  const tail: Shape = { d: "", color: "hair" };
  if (girl) {
    const root = at(-10.5, 4.5);
    const fall = (length: number, back: number): V => { const p = add(add(root, face, -back), [0, 1, 0], length); return [p[0], Math.min(p[1], FLOOR - 3.5), p[2]]; };
    tail.d = chain([[at(-8, 4.5), 4], [add(root, face, -1.5), 3.2], [fall(6, 4), 4], [fall(13, 4.5), 3.6], [fall(20, 3), 1.6]]);
  }
  const neckShape: Shape = { color: works("neck") ? "muscle" : "skin", d: chain([[add(spine(0.97), chestUp, 0), build.neck + 0.4], [add(neck, headUp, 9), build.neck]]) };
  const back: Shape = { d: cap, color: "hair" };
  const faceShape: Shape = { d: skull, color: "skin" };
  const earShape: Shape = { d: ears.join(""), color: "skin-far" };
  const mouth = facing > 0.3 ? chain([[at(7.6, -5.4, 1.7), 0.4], [at(8, -5.8, 0), 0.45]]) + chain([[at(8, -5.8, 0), 0.45], [at(7.6, -5.4, -1.7), 0.4]]) : "";
  const eyes: Shape = { d: eye(1) + eye(-1) + mouth, color: "face" };
  const crown: Shape = { d: fringe, color: "hair" };
  if (facing > -0.25) headShapes.push(back, faceShape, eyes, crown, earShape);
  else headShapes.push(faceShape, eyes, crown, back, earShape);
  const headDepth = view.depth(head);
  if (girl) parts.push({ depth: middle + (facing > 0 ? -12 : 12), shapes: [tail] });
  parts.push({ depth: middle + (dot(chestFront, view.to) > -0.2 ? 0.2 : -0.2), shapes: [neckShape] });
  parts.push({ depth: Math.abs(headDepth - middle) < 6 ? middle + 0.4 : headDepth, shapes: headShapes });

  // Things
  const behind: Shape[] = [];
  const nearZ = 19;
  const box = (x1: number, x2: number, y1: number, y2: number, z1: number, z2: number) =>
    outline([x1, x2].flatMap((x) => [y1, y2].flatMap((y) => [z1, z2].map((z) => view.point([x, y, z])))));
  for (const prop of props) {
    if (prop.kind === "wall") behind.push({ d: box(prop.x, prop.x + 2, -40, FLOOR, -36, 36), color: "wall" });
    if (prop.kind === "chair") {
      const top = prop.top ?? 120, right = prop.x + prop.width;
      const leg = (x: number, z: number) => box(x, x + 3, top, FLOOR, z, z + 3);
      const seat = { d: box(prop.x, right, top, top + 5, -nearZ, nearZ), color: "prop" as const };
      const legs = { d: leg(prop.x + 2, -nearZ + 1) + leg(right - 5, -nearZ + 1) + leg(prop.x + 2, nearZ - 4) + leg(right - 5, nearZ - 4), color: "prop-dark" as const };
      behind.push(legs, seat);
    }
    if (prop.kind === "dumbbell") {
      const list = prop.hands === "near" ? [0] : [0, 1];
      for (const i of list) {
        const { elbow, hand } = bones[i];
        const grip = add(hand, unit(sub(hand, elbow)), 3.5);
        const axis: V = isFront(motion) ? out : unit([0.35, 0, 1]);
        const a = add(grip, axis, 7.5), b = add(grip, axis, -7.5);
        const plate = (p: V, s: number): string => chain([[p, 5], [add(p, axis, 3 * s), 5]]);
        const first = view.depth(a) > view.depth(b);
        const [near, far, sn] = first ? [a, b, 1] : [b, a, -1];
        const d = view.depth(mixV(elbow, hand, 0.55)) + 1;
        parts.push({ depth: d - 0.1, shapes: [{ d: plate(far, -sn) + chain([[a, 1.6], [b, 1.6]]), color: "prop-dark" }] });
        parts.push({ depth: d + 0.1, shapes: [{ d: plate(near, sn), color: "prop-dark" }] });
      }
    }
    if (prop.kind === "band") {
      const string = (points: V[]) => ({ d: `M${points.map((p) => view.point(p).map(n).join(" ")).join("L")}`, color: "band" as const, line: 2.6 });
      const [h1, h2] = bones.map((b) => add(b.hand, unit(sub(b.hand, b.elbow)), 3.5));
      const [f1, f2] = bones.map((b) => add(b.ankle, [4, 5, 0]));
      if (prop.to === "hands") parts.push({ depth: 999, shapes: [string([h1, h2])] });
      else if (prop.to === "ankles") parts.push({ depth: 999, shapes: [string([bones[0].ankle, bones[1].ankle])] });
      else if (prop.to === "feet") parts.push({ depth: view.depth(h2), shapes: [string([h2, f2])] }, { depth: view.depth(h1) + 2, shapes: [string([h1, f1])] });
      else {
        const p = prop.to;
        parts.push({ depth: view.depth(h2), shapes: [string([[p[0], p[1], -14], h2])] }, { depth: view.depth(h1), shapes: [string([[p[0], p[1], 14], h1])] });
      }
    }
  }

  // A soft shadow under everything that is near the floor
  const spots = [hip, spine(0.9), ...bones.flatMap((b) => [b.hand, b.knee, b.ankle, b.elbow])].map((p) => view.point([p[0], FLOOR, p[2]]));
  const xs = spots.map((p) => p[0]), ys = spots.map((p) => p[1]);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2, rx = (Math.max(...xs) - Math.min(...xs)) / 2 + 11;
  const cy = (Math.min(...ys) + Math.max(...ys)) / 2, ry = Math.max(5, (Math.max(...ys) - Math.min(...ys)) / 2 + 3.5);
  const shadow: Shape = { d: `M${n(cx - rx)} ${n(cy)}a${n(rx)} ${n(ry)} 0 1 0 ${n(2 * rx)} 0a${n(rx)} ${n(ry)} 0 1 0 ${n(-2 * rx)} 0Z`, color: "shadow" };
  parts.sort((a, b) => a.depth - b.depth);
  const edges = [head, ...bones.flatMap((b) => [b.elbow, b.hand, b.knee, b.ankle]), hip].map(view.point);
  for (const prop of props) {
    if (prop.kind === "chair") edges.push(...[prop.x, prop.x + prop.width].map((x) => view.point([x, prop.top ?? 120, nearZ])));
    if (prop.kind === "wall") edges.push(view.point([prop.x, 100, 0]));
  }
  return { shapes: [shadow, ...behind, ...parts.flatMap((part) => part.shapes)], spots: edges };
}

type P = [number, number];
/** Two circles joined by their outer edges */
function piece(from: P, r1: number, to: P, r2: number): string {
  const circle = (c: P, r: number) => `M${n(c[0] - r)} ${n(c[1])}a${n(r)} ${n(r)} 0 1 1 ${n(2 * r)} 0a${n(r)} ${n(r)} 0 1 1 ${n(-2 * r)} 0Z`;
  const distance = Math.hypot(to[0] - from[0], to[1] - from[1]);
  if (distance <= Math.abs(r1 - r2) + 0.05) return r1 > r2 ? circle(from, r1) : circle(to, r2);
  const angle = Math.atan2(to[1] - from[1], to[0] - from[0]);
  const spread = Math.acos((r1 - r2) / distance);
  const edge = (c: P, r: number, a: number) => `${n(c[0] + r * Math.cos(a))} ${n(c[1] + r * Math.sin(a))}`;
  return (
    `M${edge(from, r1, angle + spread)}A${n(r1)} ${n(r1)} 0 ${spread < Math.PI / 2 ? 1 : 0} 1 ${edge(from, r1, angle - spread)}` +
    `L${edge(to, r2, angle - spread)}A${n(r2)} ${n(r2)} 0 ${spread > Math.PI / 2 ? 1 : 0} 1 ${edge(to, r2, angle + spread)}Z`
  );
}

/** The outer line around a group of points */
function outline(points: P[]): string {
  const list = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const turn = (o: P, a: P, b: P) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (items: P[]) => {
    const kept: P[] = [];
    for (const p of items) {
      while (kept.length >= 2 && turn(kept[kept.length - 2], kept[kept.length - 1], p) <= 0) kept.pop();
      kept.push(p);
    }
    return kept.slice(0, -1);
  };
  return `M${[...half(list), ...half(list.reverse())].map((p) => `${n(p[0])} ${n(p[1])}`).join("L")}Z`;
}

const boxes = new Map<Motion, string>();

/** The part of the picture that the whole movement needs, so lying and standing exercises both fill their frame. */
export function viewBox(motion: Motion): string {
  let box = boxes.get(motion);
  if (!box) {
    const steps = motion.frames.length * 2;
    const spots = Array.from({ length: steps }, (_, i) => draw(motion, "boy", poseAt(motion, (i / steps) * motion.seconds)).spots).flat();
    const xs = spots.map((p) => p[0]), ys = spots.map((p) => p[1]);
    const left = Math.min(...xs) - 17, right = Math.max(...xs) + 17;
    const top = Math.min(...ys) - 16, bottom = FLOOR + 10;
    const width = Math.max(right - left, 124), height = Math.max(bottom - top, 96);
    box = [(left + right - width) / 2, bottom - height, width, height].map(n).join(" ");
    boxes.set(motion, box);
  }
  return box;
}
