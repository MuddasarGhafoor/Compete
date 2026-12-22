/**
 * Draws the exercise figures. A pose says where the hips, hands and feet are and how far the body
 * leans; elbows and knees are worked out from that, so arms and legs always keep their length.
 * Pure functions that return SVG paths (used on the server and in the browser).
 *
 * The picture is 200 x 170, with the floor at y = 157. Side view: the figure faces right.
 * Lean: 0 = upright, 90 = face down (head on the right), -90 = on the back (head on the left).
 */

export type Figure = "boy" | "girl";
type Point = [number, number];

export type Pose = {
  /** Hips */
  h: Point;
  /** Lean of the upper body, in degrees */
  l: number;
  /** Extra turn of the head, in degrees */
  k?: number;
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
  /** An elastic band from the hands to the feet, between the hands or feet, or to a fixed point */
  | { kind: "band"; to: "feet" | "hands" | "ankles" | Point };

export type Motion = {
  /** Poses in order; the movement goes through them and back to the first */
  frames: Pose[];
  /** Seconds for one full round */
  seconds: number;
  view?: "side" | "front";
  props?: Prop[];
  /** Zoomed out a little, for jumps and arms overhead */
  tall?: boolean;
  /** The arms stay straight and swing toward or away from the viewer, so they only look shorter */
  flatArms?: boolean;
};

/** Color names; each one is a CSS variable (--figure-...) in globals.css. */
export type ShapeColor =
  | "skin" | "skin-far" | "hair" | "shoe" | "shoe-far"
  | "top" | "bottom" | "bottom-far" | "prop" | "prop-dark" | "band" | "floor";

export type Shape = { d: string; color: ShapeColor; line?: number };

const THIGH = 36;
const SHIN = 35;
const UPPER_ARM = 25;
const FOREARM = 24;
const FLOOR = 157;

const rad = (degrees: number) => (degrees * Math.PI) / 180;
const n = (value: number) => (Math.round(value * 10) / 10).toString();
const xy = (point: Point) => `${n(point[0])} ${n(point[1])}`;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const mixPoint = (a: Point, b: Point, t: number): Point => [mix(a[0], b[0], t), mix(a[1], b[1], t)];
const move = (point: Point, x: number, y: number): Point => [point[0] + x, point[1] + y];
const along = (point: Point, direction: Point, distance: number): Point =>
  move(point, direction[0] * distance, direction[1] * distance);

/** The joint between two bones, and where the end really lands (never farther than the bones reach). */
function bend(from: Point, to: Point, first: number, second: number, side: number): [Point, Point] {
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const distance = Math.hypot(dx, dy) || 1;
  const reach = Math.max(Math.min(distance, first + second - 0.3), Math.abs(first - second) + 0.3);
  const ux = dx / distance;
  const uy = dy / distance;
  const middle = (first * first - second * second + reach * reach) / (2 * reach);
  const out = Math.sqrt(Math.max(0, first * first - middle * middle)) * side;
  return [
    [from[0] + ux * middle - uy * out, from[1] + uy * middle + ux * out],
    [from[0] + ux * reach, from[1] + uy * reach],
  ];
}

/** A rounded shape that is `r1` thick at one end and `r2` at the other. */
function limb(from: Point, to: Point, r1: number, r2: number, color: ShapeColor): Shape {
  const angle = Math.atan2(to[1] - from[1], to[0] - from[0]);
  const distance = Math.hypot(to[0] - from[0], to[1] - from[1]) || 0.01;
  const spread = Math.acos(Math.max(-1, Math.min(1, (r1 - r2) / distance)));
  const edge = (center: Point, r: number, turn: number): Point => [
    center[0] + r * Math.cos(turn),
    center[1] + r * Math.sin(turn),
  ];
  const d =
    `M${xy(edge(from, r1, angle + spread))}A${r1} ${r1} 0 1 1 ${xy(edge(from, r1, angle - spread))}` +
    `L${xy(edge(to, r2, angle - spread))}A${r2} ${r2} 0 0 1 ${xy(edge(to, r2, angle + spread))}Z`;
  return { d, color };
}

const circle = (center: Point, r: number, color: ShapeColor): Shape => ({
  d: `M${n(center[0] - r)} ${n(center[1])}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`,
  color,
});
const line = (points: Point[], color: ShapeColor, width: number): Shape => ({
  d: `M${points.map(xy).join("L")}`,
  color,
  line: width,
});

/** Places a drawn outline (around 0,0) at a point, turned. `outline` is a list of commands and points. */
function place(outline: [string, ...Point[]][], center: Point, degrees: number, color: ShapeColor): Shape {
  const cos = Math.cos(rad(degrees));
  const sin = Math.sin(rad(degrees));
  const d = outline
    .map(([command, ...points]) =>
      command + points.map(([x, y]) => xy([center[0] + x * cos - y * sin, center[1] + x * sin + y * cos])).join(" "),
    )
    .join("");
  return { d: `${d}Z`, color };
}

const HAIR_SIDE: Record<Figure, [string, ...Point[]][]> = {
  boy: [
    ["M", [10.8, -4.5]],
    ["C", [9, -13.5], [-5, -14.5], [-10, -7.5]],
    ["C", [-12, -3], [-11.5, 1], [-9.8, 4.5]],
    ["L", [-6, 3.5]],
    ["C", [-6, 0], [-5, -2.5], [-3, -4.5]],
    ["C", [2, -3.8], [7, -4], [10.8, -4.5]],
  ],
  girl: [
    ["M", [10.6, -3.5]],
    ["C", [8, -13], [-4, -14.5], [-9.5, -8]],
    ["C", [-13, -3], [-12, 5], [-7.5, 8]],
    ["C", [-5, 4], [-4.5, -1], [-2, -3.5]],
    ["C", [3, -3], [7, -4], [10.6, -3.5]],
  ],
};
const HAIR_FRONT: Record<Figure, [string, ...Point[]][]> = {
  boy: [
    ["M", [-10.9, -1]],
    ["C", [-12.5, -15.5], [12.5, -15.5], [10.9, -1]],
    ["C", [8, -6.5], [-5, -7], [-10.9, -1]],
  ],
  girl: [
    ["M", [-11, 3]],
    ["C", [-14, -16], [14, -16], [11, 3]],
    ["C", [9, -4], [2, -6], [-1, -8]],
    ["C", [-3, -5], [-9, -3], [-11, 3]],
  ],
};

/** The pose at a moment of the movement (`time` in seconds), easing in and out of each pose. */
export function poseAt(motion: Motion, time: number): Pose {
  const { frames, seconds } = motion;
  if (frames.length === 1) return frames[0];
  const place = ((time / seconds) % 1) * frames.length;
  const index = Math.floor(place);
  // A short pause at each pose makes slow movements easier to read; quick ones never stop.
  const pause = seconds / frames.length > 0.8 ? 0.12 : 0;
  const part = Math.min(1, Math.max(0, (place - index - pause) / (1 - 2 * pause)));
  return mixPose(motion, frames[index], frames[(index + 1) % frames.length], part * part * (3 - 2 * part));
}

const angleOf = (from: Point, to: Point) => Math.atan2(to[1] - from[1], to[0] - from[0]);

/**
 * Where a hand or foot is between two poses. It swings around its shoulder or hip, so a straight arm
 * or leg stays straight. On the floor it stays put, or takes a low step.
 */
function swing(from: Point, to: Point, roots: [Point, Point, Point], t: number, front: Point): Point {
  const straight = mixPoint(from, to, t);
  const distance = Math.hypot(to[0] - from[0], to[1] - from[1]);
  if (distance < 6) return straight;
  if (from[1] > 136 && to[1] > 136) {
    return move(straight, 0, -Math.min(9, distance / 5) * Math.sin(Math.PI * t));
  }
  const [rootFrom, rootTo, root] = roots;
  const start = angleOf(rootFrom, from);
  let turn = angleOf(rootTo, to) - start;
  if (turn > Math.PI) turn -= 2 * Math.PI;
  if (turn < -Math.PI) turn += 2 * Math.PI;
  // Half a turn could go either way: arms and legs pass in front of the body, not through it.
  if (Math.abs(turn) > 1.75) {
    const middle = start + turn / 2;
    if (Math.cos(middle) * front[0] + Math.sin(middle) * front[1] < 0) turn -= Math.sign(turn) * 2 * Math.PI;
  }
  const length = mix(
    Math.hypot(from[0] - rootFrom[0], from[1] - rootFrom[1]),
    Math.hypot(to[0] - rootTo[0], to[1] - rootTo[1]),
    t,
  );
  return along(root, [Math.cos(start + turn * t), Math.sin(start + turn * t)], length);
}

function mixPose(motion: Motion, from: Pose, to: Pose, t: number): Pose {
  const h = mixPoint(from.h, to.h, t);
  const l = mix(from.l, to.l, t);
  const isFront = motion.view === "front";
  const up: Point = [Math.sin(rad(l)), -Math.cos(rad(l))];
  const right: Point = [-up[1], up[0]];
  /** The shoulder or hip in the first pose, the second pose and now; `side` is -1, 0 or 1 */
  const roots = (height: number, out: number, side: number): [Point, Point, Point] =>
    [from, to, { h, l }].map((pose) => {
      const turn = rad(pose.l);
      const top = along(pose.h, [Math.sin(turn), -Math.cos(turn)], height);
      return isFront ? along(top, [Math.cos(turn), Math.sin(turn)], out * side) : top;
    }) as [Point, Point, Point];
  const limbAt = (a: Point, b: Point, height: number, out: number, side: 1 | -1) =>
    swing(a, b, roots(height, out, side), t, isFront ? along([0, 0], right, side) : right);
  const arm = (a: Point, b: Point, side: 1 | -1) =>
    motion.flatArms ? mixPoint(a, b, t) : limbAt(a, b, 45, 13, side);
  return {
    h,
    l,
    k: mix(from.k ?? 0, to.k ?? 0, t),
    a: arm(from.a, to.a, -1),
    b: arm(from.b ?? from.a, to.b ?? to.a, 1),
    f: limbAt(from.f, to.f, 0, 7.5, -1),
    g: limbAt(from.g ?? from.f, to.g ?? to.f, 0, 7.5, 1),
    t: mix(from.t ?? 0, to.t ?? 0, t),
    u: mix(from.u ?? from.t ?? 0, to.u ?? to.t ?? 0, t),
    e: t < 0.5 ? from.e : to.e,
    o: t < 0.5 ? (from.o ?? from.e) : (to.o ?? to.e),
  };
}

/** A knee or elbow never goes through the floor; it points toward the viewer instead. */
const above = ([joint, end]: [Point, Point], thick: number): [Point, Point] => [
  [joint[0], Math.min(joint[1], FLOOR - thick)],
  end,
];

/** A straight arm that points partly toward the viewer: the elbow stays on the line. */
const straightArm = (from: Point, to: Point): [Point, Point] => {
  const distance = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1;
  const end = mixPoint(from, to, Math.min(1, (UPPER_ARM + FOREARM - 0.3) / distance));
  return [mixPoint(from, end, 0.51), end];
};

/** Every shape of the picture, back to front. The number and order stay the same for one exercise. */
export function drawPose(motion: Motion, figure: Figure, pose: Pose): Shape[] {
  const body = motion.view === "front" ? drawFront(figure, pose, motion.flatArms) : drawSide(figure, pose, motion.flatArms);
  const props = motion.props ?? [];
  const behind: Shape[] = [];
  const front: Shape[] = [];

  for (const prop of props) {
    if (prop.kind === "wall") behind.push({ d: `M${prop.x} -40V${FLOOR}`, color: "prop-dark", line: 5 });
    if (prop.kind === "chair") {
      const top = prop.top ?? 120;
      const right = prop.x + prop.width;
      behind.push(
        line([[prop.x + 5, top], [prop.x + 5, FLOOR - 2]], "prop-dark", 4),
        line([[right - 5, top], [right - 5, FLOOR - 2]], "prop-dark", 4),
        line([[prop.x + 2, top + 2], [right - 2, top + 2]], "prop", 7),
      );
    }
    if (prop.kind === "dumbbell") {
      for (const hand of prop.hands === "near" ? [body.hands[0]] : [body.hands[1], body.hands[0]]) {
        front.push(
          line([move(hand, -7, 0), move(hand, 7, 0)], "prop-dark", 3),
          line([move(hand, -7, -3), move(hand, -7, 3)], "prop-dark", 5),
          line([move(hand, 7, -3), move(hand, 7, 3)], "prop-dark", 5),
        );
      }
    }
    if (prop.kind === "band") {
      const [nearHand, farHand] = body.hands;
      const [nearFoot, farFoot] = body.feet;
      if (prop.to === "hands") front.push(line([nearHand, farHand], "band", 3));
      else if (prop.to === "ankles") front.push(line([nearFoot, farFoot], "band", 3));
      else if (prop.to === "feet") front.push(line([farHand, farFoot], "band", 3), line([nearHand, nearFoot], "band", 3));
      else front.push(line([prop.to, nearHand], "band", 3));
    }
  }
  return [line([[-20, FLOOR], [220, FLOOR]], "floor", 2), ...behind, ...body.shapes, ...front];
}

type Drawn = { shapes: Shape[]; hands: [Point, Point]; feet: [Point, Point] };

function drawSide(figure: Figure, pose: Pose, flatArms = false): Drawn {
  const girl = figure === "girl";
  const lean = rad(pose.l);
  const look = rad(pose.l + (pose.k ?? 0));
  const up: Point = [Math.sin(lean), -Math.cos(lean)];
  const hip = pose.h;
  const shoulder = along(hip, up, girl ? 43 : 46);
  const head = along(shoulder, [Math.sin(look), -Math.cos(look)], 20);
  const farHip = move(hip, 4, -1);
  const farShoulder = move(shoulder, 4, -1);

  const [knee, ankle] = above(bend(hip, pose.f, THIGH, SHIN, -1), 6.5);
  const [farKnee, farAnkle] = above(bend(farHip, move(pose.g ?? pose.f, 4, -1), THIGH, SHIN, -1), 6.5);
  const armTo = (from: Point, to: Point, side: number) =>
    flatArms ? straightArm(from, to) : above(bend(from, to, UPPER_ARM, FOREARM, side), 4.6);
  const [elbow, hand] = armTo(shoulder, pose.a, pose.e ?? 1);
  const [farElbow, farHand] = armTo(farShoulder, move(pose.b ?? pose.a, 4, -1), pose.o ?? pose.e ?? 1);
  const toe = (from: Point, degrees: number): Point => {
    const turn = rad(degrees);
    return move(from, 13 * Math.cos(turn) - 3 * Math.sin(turn), 13 * Math.sin(turn) + 3 * Math.cos(turn));
  };
  const waist = along(hip, up, 17);
  const chest = along(shoulder, up, -7);
  const [hipWidth, waistWidth, chestWidth] = girl ? [11.5, 8, 10] : [10.5, 10, 12.5];

  const shapes: Shape[] = [
    limb(farShoulder, farElbow, 5, 4.2, "skin-far"),
    limb(farElbow, farHand, 4.2, 3.4, "skin-far"),
    limb(farKnee, farAnkle, 6, 4, girl ? "bottom-far" : "skin-far"),
    limb(farHip, farKnee, 10, 6.5, "bottom-far"),
    limb(farAnkle, toe(farAnkle, pose.u ?? pose.t ?? 0), 4, 3, "shoe-far"),
    limb(shoulder, head, 4.6, 4.6, "skin"),
    limb(waist, chest, waistWidth, chestWidth, "top"),
    limb(hip, waist, hipWidth, waistWidth, "top"),
    limb(hip, along(hip, up, 4), hipWidth, hipWidth - 0.6, "bottom"),
  ];
  if (girl) {
    // The ponytail hangs down, but never through the floor.
    const back: Point = [head[0] - Math.cos(look) * 10, head[1] - Math.sin(look) * 10];
    const end: Point = [back[0] - Math.cos(look) * 5 - 2, Math.min(back[1] + 17, FLOOR - 5)];
    shapes.push({
      d: `M${xy(move(back, 2, -4))}Q${xy(move(back, -9, -4))} ${xy(end)}`,
      color: "hair",
      line: 7,
    });
  }
  shapes.push(
    circle(head, 10.5, "skin"),
    place(HAIR_SIDE[figure], head, pose.l + (pose.k ?? 0), "hair"),
    limb(knee, ankle, 6.5, 4.2, girl ? "bottom" : "skin"),
    limb(hip, knee, girl ? 10.6 : 11, girl ? 6.9 : 7, girl ? "bottom" : "skin"),
  );
  if (!girl) shapes.push(limb(hip, mixPoint(hip, knee, 0.68), 11, 8.4, "bottom"));
  shapes.push(
    limb(ankle, toe(ankle, pose.t ?? 0), 4.4, 3.2, "shoe"),
    limb(elbow, hand, 4.6, 3.6, "skin"),
    limb(shoulder, elbow, girl ? 5.3 : 6.4, 4.6, "skin"),
  );
  if (!girl) shapes.push(limb(shoulder, mixPoint(shoulder, elbow, 0.55), 7.2, 6.2, "top"));
  return { shapes, hands: [hand, farHand], feet: [ankle, farAnkle] };
}

function drawFront(figure: Figure, pose: Pose, flatArms = false): Drawn {
  const girl = figure === "girl";
  const tilt = rad(pose.l);
  const up: Point = [Math.sin(tilt), -Math.cos(tilt)];
  const right: Point = [Math.cos(tilt), Math.sin(tilt)];
  const hip = pose.h;
  const neck = along(hip, up, girl ? 43 : 46);
  const look = rad(pose.l + (pose.k ?? 0));
  const head = along(neck, [Math.sin(look), -Math.cos(look)], 20);
  const wide = girl ? 11.5 : 14.5;

  /** Elbows and knees point away from the body unless the pose says otherwise. */
  const outward = (from: Point, to: Point, first: number, second: number, side: 1 | -1, turn?: 1 | -1) => {
    const options = [bend(from, to, first, second, 1), bend(from, to, first, second, -1)];
    const score = ([joint]: [Point, Point]) => (joint[0] * right[0] + joint[1] * right[1]) * side * (turn ?? 1);
    return above(score(options[0]) >= score(options[1]) ? options[0] : options[1], 5);
  };
  const shoulders: [Point, Point] = [along(neck, right, -wide), along(neck, right, wide)];
  const hips: [Point, Point] = [along(hip, right, -7.5), along(hip, right, 7.5)];
  const arms = flatArms
    ? [straightArm(shoulders[0], pose.a), straightArm(shoulders[1], pose.b ?? pose.a)]
    : [
        outward(shoulders[0], pose.a, UPPER_ARM, FOREARM, -1, pose.e),
        outward(shoulders[1], pose.b ?? pose.a, UPPER_ARM, FOREARM, 1, pose.o),
      ];
  const legs = [
    outward(hips[0], pose.f, THIGH, SHIN, -1),
    outward(hips[1], pose.g ?? pose.f, THIGH, SHIN, 1),
  ];
  const waist = along(hip, up, 19);
  const outline = (points: Point[], color: ShapeColor): Shape[] => {
    const d = `M${points.map(xy).join("L")}Z`;
    return [{ d, color }, { d, color, line: 9 }];
  };
  const waistWidth = girl ? 6.5 : 9;

  const shapes: Shape[] = [];
  if (girl) {
    const end: Point = [head[0] + 13 * right[0], Math.min(head[1] + 15, FLOOR - 5)];
    shapes.push({ d: `M${xy(along(head, up, 7))}Q${xy(along(along(head, right, 17), up, 7))} ${xy(end)}`, color: "hair", line: 7 });
  }
  shapes.push(limb(neck, head, 4.8, 4.8, "skin"));
  legs.forEach(([knee, ankle], index) => {
    const from = hips[index];
    const length = Math.hypot(ankle[0] - knee[0], ankle[1] - knee[1]) || 1;
    const down: Point = [(ankle[0] - knee[0]) / length, (ankle[1] - knee[1]) / length];
    // Feet turn out a little while standing; lying down they just follow the leg.
    const toe = Math.abs(pose.l) > 45 ? along(ankle, down, 6) : move(ankle, index ? 4 : -4, 4);
    shapes.push(
      limb(ankle, toe, 4.6, 4, "shoe"),
      limb(knee, ankle, 6.4, 4.4, girl ? "bottom" : "skin"),
      limb(from, knee, 9.4, 6.8, girl ? "bottom" : "skin"),
    );
    if (!girl) shapes.push(limb(from, mixPoint(from, knee, 0.68), 9.6, 8.6, "bottom"));
  });
  shapes.push(
    ...outline([along(hip, right, -8), along(hip, right, 8), along(along(hip, up, 7), right, 7), along(along(hip, up, 7), right, -7)], "bottom"),
    ...outline(
      [
        along(along(neck, up, -3), right, -wide + 3),
        along(along(neck, up, -3), right, wide - 3),
        along(waist, right, waistWidth),
        along(along(hip, up, 8), right, waistWidth + 1),
        along(along(hip, up, 8), right, -waistWidth - 1),
        along(waist, right, -waistWidth),
      ],
      "top",
    ),
    circle(head, 10.5, "skin"),
    place(HAIR_FRONT[figure], head, pose.l + (pose.k ?? 0), "hair"),
  );
  arms.forEach(([elbow, hand], index) => {
    shapes.push(limb(elbow, hand, 4.6, 3.6, "skin"), limb(shoulders[index], elbow, girl ? 5.2 : 6, 4.6, "skin"));
    if (!girl) shapes.push(limb(shoulders[index], mixPoint(shoulders[index], elbow, 0.55), 6.8, 6, "top"));
  });
  return { shapes, hands: [arms[0][1], arms[1][1]], feet: [legs[0][1], legs[1][1]] };
}

export const viewBox = (motion: Motion) => (motion.tall ? "-17 -33 234 199" : "0 -4 200 170");
