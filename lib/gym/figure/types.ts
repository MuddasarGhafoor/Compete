/**
 * The poses of an exercise, written as a flat picture of 200 x 170 with the floor at y = 157.
 * Side view = the figure faces right, front view = it faces the viewer. The third number of a point is what the flat
 * picture can't show: how far out to the side (side view) or toward the viewer (front view).
 * Lean: 0 = upright, 90 = face down (head on the right), -90 = on the back (head on the left).
 * Everything else (knees, elbows, hands on the floor, the way from pose to pose) is worked out in pose.ts.
 */

export type Figure = "boy" | "girl";
export type Point = [number, number] | [number, number, number];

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
  /** Turn of the whole body around its own length (side view), in degrees: + = the near side comes forward, - = it opens up */
  r?: number;
  /** Near hand (front view: the hand on the left) */
  a: Point;
  /** Far hand (front view: the hand on the right). Same as `a` when left out. */
  b?: Point;
  /** Near foot (front view: left foot) */
  f: Point;
  /** Far foot (front view: right foot). Same as `f` when left out. */
  g?: Point;
  /** Where the near and far knee is, for a leg that swings through the air to the side (side view). Worked out when left out. */
  kf?: Point;
  kg?: Point;
  /** Turn of the near and far foot, in degrees (side view only) */
  t?: number;
  u?: number;
  /** Which way the near and far elbow bend: 1 = backward (usual), -1 = forward */
  e?: 1 | -1;
  o?: 1 | -1;
  /** What the near and far hand do. Worked out from the place of the hand when left out; `q` is the same as `p`. */
  p?: Hold;
  q?: Hold;
  /** Time until the next pose, compared to the other poses (1 = normal) */
  s?: number;
  /** Moves through this pose without slowing down */
  via?: true;
  /** The top of a jump: turns around without waiting */
  air?: true;
  /** How far the near and far knee point outward: 0 = straight ahead, 1 = to the side; `m` is the same as `n` when left out */
  n?: number;
  m?: number;
};

/**
 * free = loose, fist = closed, flat = on the floor or a chair, wall = on a wall, grip = around a weight or band,
 * head = beside the ear, hips = on the hip, palms = pressed together, back = on the lower back,
 * cup = around the end of a weight held with both hands, foot, shin, knee = holding that part of the leg on the same side
 */
export type Hold = "free" | "fist" | "flat" | "wall" | "grip" | "head" | "hips" | "palms" | "back" | "foot" | "shin" | "knee" | "cup";

export type Prop =
  | { kind: "chair"; x: number; width: number; top?: number }
  | { kind: "wall"; x: number }
  | { kind: "dumbbell"; hands?: "both" | "near" | "together" }
  | { kind: "band"; to: "feet" | "foot" | "hands" | "ankles" | "back" };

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
  /** How far the camera looks down from above, in degrees (9 when left out) */
  tilt?: number;
  /** How closed or holding hands are turned: in = palms face each other (usual), under = palms up in a curl, over = palms down */
  grip?: "in" | "under" | "over";
  /** Which pose shows the exercise best on a still picture; the second one when left out */
  still?: number;
};
