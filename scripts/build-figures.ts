/**
 * Builds the 3D bodies of the exercise figures: public/body/boy.bin and girl.bin (gzipped, read by
 * lib/gym/figure/mesh.ts). Only needed again when the body, the clothes or the muscle shapes change.
 *
 * Source: the MakeHuman body files (CC0, https://github.com/makehumancommunity/makehuman). Put these in one folder:
 * from makehuman/data: 3dobjs/base.obj, rigs/default.mhskel, rigs/default_weights.mhw, and from targets/macrodetails
 * the 8 files named in `recipes`. Then run: pnpm exec tsx scripts/build-figures.ts <folder>
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { BONES, MUSCLES, type BodyHeader } from "../lib/gym/figure/format";

type V = [number, number, number];
type Figure = "boy" | "girl";
const folder = process.argv[2];
if (!folder) throw new Error("Give the folder with the MakeHuman files");
const read = (name: string) => readFileSync(join(folder, name), "utf8");

const recipes: Record<Figure, [string, number][]> = {
  boy: [["caucasian-male-young", 0.6], ["asian-male-young", 0.4], ["universal-male-young-maxmuscle-averageweight", 0.55], ["universal-male-young-averagemuscle-minweight", 0.1]],
  girl: [["caucasian-female-young", 0.6], ["asian-female-young", 0.4], ["universal-female-young-maxmuscle-averageweight", 0.3], ["universal-female-young-averagemuscle-minweight", 0.25]],
};

const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const len = (a: V) => Math.hypot(a[0], a[1], a[2]);
const unit = (a: V): V => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const mixV = (a: V, b: V, t: number): V => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** MakeHuman has 163 bones; the figure moves with these few. */
function boneFor(name: string): string {
  const [n, s] = name.split(".");
  if (/^(root|pelvis|spine05)/.test(n)) return "pelvis";
  if (n === "spine04") return "spine1";
  if (n === "spine03") return "spine2";
  if (n === "spine02") return "spine3";
  if (n === "spine01" || n === "breast") return "chest";
  if (n === "neck01" || n === "neck02") return "neck";
  if (n === "clavicle" || n === "shoulder01") return "collar" + s;
  if (n === "upperarm01") return "arm1" + s;
  if (n === "upperarm02") return "arm2" + s;
  if (n === "lowerarm01") return "fore1" + s;
  if (n === "lowerarm02") return "fore2" + s;
  if (n === "wrist" || n.startsWith("metacarpal")) return "hand" + s;
  const finger = n.match(/^finger(\d)-(\d)/);
  if (finger) return `f${finger[1]}${finger[2]}${s}`;
  if (n === "upperleg01") return "thigh1" + s;
  if (n === "upperleg02") return "thigh2" + s;
  if (n.startsWith("lowerleg")) return "shin" + s;
  if (n === "foot") return "foot" + s;
  if (n.startsWith("toe")) return "toe" + s;
  return "head";
}

function build(figure: Figure) {
  const girl = figure === "girl";
  const X: V[] = [];
  const faces: number[][] = [], eyeFaces: number[][] = [];
  let group = "";
  for (const line of read("base.obj").split("\n")) {
    if (line.startsWith("v ")) X.push(line.trim().split(/\s+/).slice(1, 4).map(Number) as V);
    else if (line.startsWith("g ")) group = line.slice(2).trim();
    else if (line.startsWith("f ")) {
      const list = group === "body" ? faces : /^helper-[lr]-eye$/.test(group) ? eyeFaces : null;
      list?.push(line.trim().split(/\s+/).slice(1).map((t) => parseInt(t, 10) - 1));
    }
  }
  for (const [name, amount] of recipes[figure])
    for (const line of read(name + ".target").split("\n")) {
      if (!line || line[0] === "#") continue;
      const [i, x, y, z] = line.trim().split(/\s+/).map(Number);
      X[i] = [X[i][0] + x * amount, X[i][1] + y * amount, X[i][2] + z * amount];
    }

  // Joints
  const skeleton = JSON.parse(read("default.mhskel"));
  const joint = (id: string): V => {
    const list: number[] = skeleton.joints[id];
    return list.reduce<V>((sum, i) => [sum[0] + X[i][0] / list.length, sum[1] + X[i][1] / list.length, sum[2] + X[i][2] / list.length], [0, 0, 0]);
  };
  const start = (bone: string) => joint(skeleton.bones[bone].head);
  const J: Record<string, V> = { spine1: start("spine04"), spine2: start("spine03"), spine3: start("spine02"), chest: start("spine01"), neck: start("neck01"), head: start("neck03") };
  for (const s of ["R", "L"]) {
    Object.assign(J, {
      ["collar" + s]: start("clavicle." + s), ["arm" + s]: start("upperarm01." + s), ["elbow" + s]: start("lowerarm01." + s), ["wrist" + s]: start("wrist." + s),
      ["hip" + s]: start("upperleg01." + s), ["knee" + s]: start("lowerleg01." + s), ["ankle" + s]: start("foot." + s), ["toe" + s]: start("toe2-1." + s), ["eye" + s]: start("eye." + s),
    });
    for (let f = 1; f <= 5; f++) for (let k = 1; k <= 3; k++) J[`f${f}${k}${s}`] = start(`finger${f}-${k}.${s}`);
  }
  // Size: hips at 0, legs 71 long like the poses expect
  const origin = mixV(J.hipR, J.hipL, 0.5);
  const size = 71 / (len(sub(J.hipR, J.kneeR)) + len(sub(J.kneeR, J.ankleR)));
  const fit = (p: V): V => [(p[0] - origin[0]) * size, (p[1] - origin[1]) * size, (p[2] - origin[2]) * size];
  for (const key of Object.keys(J)) J[key] = fit(J[key]);

  const used = new Map<number, number>();
  const verts: V[] = [], kind: number[] = [], index: number[] = [];
  const take = (i: number, k: number) => {
    if (!used.has(i)) { used.set(i, verts.length); verts.push(fit(X[i])); kind.push(k); }
    return used.get(i)!;
  };
  const face = (q: number[]) => { index.push(q[0], q[1], q[2]); if (q.length > 3) index.push(q[0], q[2], q[3]); };
  faces.forEach((f) => face(f.map((i) => take(i, 0))));
  eyeFaces.forEach((f) => face(f.map((i) => take(i, 1))));

  const bones: Map<number, number>[] = verts.map(() => new Map());
  const weights: Record<string, [number, number][]> = JSON.parse(read("default_weights.mhw")).weights;
  for (const [name, list] of Object.entries(weights)) {
    const id = BONES.indexOf(boneFor(name));
    if (id < 0) throw new Error("No bone for " + name);
    for (const [i, w] of list) { const v = used.get(i); if (v !== undefined) bones[v].set(id, (bones[v].get(id) ?? 0) + w); }
  }
  const headBone = BONES.indexOf("head");
  verts.forEach((_, i) => { if (kind[i] === 1) bones[i] = new Map([[headBone, 1]]); });

  // Neighbours, for smoothing
  const next: Set<number>[] = verts.map(() => new Set());
  for (let i = 0; i < index.length; i += 3)
    for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { next[index[i + a]].add(index[i + b]); next[index[i + b]].add(index[i + a]); }
  const average = (points: V[], i: number): V => { const s: V = [0, 0, 0]; for (const j of next[i]) for (const d of [0, 1, 2]) s[d] += points[j][d] / next[i].size; return s; };

  // Ears: the finely detailed part at the sides of the head
  const eye = J.eyeR;
  const onHead = verts.map((v, i) => !kind[i] && v[1] > J.head[1] - 2);
  const detail = verts.map((v, i) => [...next[i]].reduce((sum, j) => sum + len(sub(v, verts[j])), 0) / next[i].size);
  let ear: number[] = verts.map((v, i) => (onHead[i] && Math.abs(v[0]) > 6 && v[2] < eye[2] - 6 && v[2] > eye[2] - 14 && v[1] < eye[1] + 2.6 && v[1] > eye[1] - 7 && detail[i] < 0.6 ? 1 : 0));
  for (let k = 0; k < 5; k++) ear = ear.map((e, i) => (onHead[i] ? e * 0.5 + ([...next[i]].reduce((sum, j) => sum + ear[j], 0) / next[i].size) * 0.5 : 0));
  ear = ear.map((e) => clamp(e * 1.25));

  /** Hair: high over the forehead, in front of the ear, low at the back (the edge is drawn by lib/gym/figure/shaders.ts) */
  const hair = verts.map((v, i) => {
    if (!onHead[i]) return 0;
    const x = Math.abs(v[0]), y = v[1] - eye[1], z = v[2] - eye[2];
    if (y < -9) return 0;
    const front = smooth(-10.5, -1, z);
    const line = girl ? -5 + 11.3 * front - 0.12 * x * front : -5.5 + 11.6 * front - 1.5 * front * smooth(3.4, 6, x);
    return smooth(line - 0.4, line + 1.2, y) * (1 - ear[i]);
  });

  // Clothes smooth out what is under them
  const arm = J.armR, half = -arm[0];
  const cover = verts.map((v, i) => {
    if (kind[i]) return 0;
    const x = Math.abs(v[0]);
    const chest = smooth(arm[1] - 22, arm[1] - 16, v[1]) * (1 - smooth(arm[1] - 3, arm[1] + 3, v[1])) * (1 - smooth(half - 3, half, x)) * smooth(-2, 4, v[2]);
    const low = (1 - smooth(3, 8, v[1])) * smooth(-16, -10, v[1]) * (1 - smooth(9, 14, x)) * (v[2] > -3 ? 1 : 0.2);
    return Math.max(chest, low, v[1] > 3 && v[1] < arm[1] - 10 && x < 15 ? 0.35 : 0);
  });
  for (let k = 0; k < 24; k++) {
    const old = verts.map((v) => v);
    old.forEach((v, i) => { if (cover[i]) verts[i] = mixV(v, average(old, i), cover[i] * (k % 2 ? -0.52 : 0.5)); });
  }
  const zone = verts.map((_, i) => i).filter((i) => cover[i] > 0.02 && verts[i][2] > -4 && verts[i][1] > arm[1] - 24);
  const around = new Set(zone);
  for (let k = 0; k < 5; k++) for (const i of [...around]) for (const j of next[i]) around.add(j);
  const area = new Map<number, number>();
  for (let i = 0; i < index.length; i += 3) {
    const q = [index[i], index[i + 1], index[i + 2]];
    if (!q.some((p) => around.has(p))) continue;
    const e = sub(verts[q[1]], verts[q[0]]), f = sub(verts[q[2]], verts[q[0]]);
    const a = Math.hypot(e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]) / 6;
    for (const p of q) area.set(p, (area.get(p) ?? 0) + a);
  }
  const reach = girl ? 3.4 : 2;
  for (let k = 0; k < 2; k++) {
    const old = verts.map((v) => v);
    for (const i of zone) {
      const s: V = [0, 0, 0];
      let total = 0;
      for (const j of around) {
        const d = len(sub(old[i], old[j]));
        if (d > reach * 2.2) continue;
        const g = Math.exp(-((d / reach) ** 2)) * (area.get(j) ?? 0);
        total += g;
        for (const c of [0, 1, 2]) s[c] += old[j][c] * g;
      }
      if (total) verts[i] = mixV(old[i], [s[0] / total, s[1] / total, s[2] / total], cover[i]);
    }
  }

  const floor = Math.min(...verts.map((v) => v[1]));
  const normals = (): V[] => {
    const N: V[] = verts.map(() => [0, 0, 0]);
    for (let i = 0; i < index.length; i += 3) {
      const e = sub(verts[index[i + 1]], verts[index[i]]), f = sub(verts[index[i + 2]], verts[index[i]]);
      const n: V = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
      for (const k of [0, 1, 2]) for (const d of [0, 1, 2]) N[index[i + k]][d] += n[d];
    }
    return N.map(unit);
  };
  // Hair and clothes stand a little off the skin
  let N = normals();
  let thick = hair.map((h, i) => {
    if (kind[i]) return 0;
    const v = verts[i], x = Math.abs(v[0]);
    const cloth = v[1] > J.neck[1] + 1 || x > half + 9 ? 0 : v[1] > 4 ? (girl ? 0.2 : 0.55) : !girl && v[1] > J.kneeR[1] + 12 ? 0.75 : 0.1;
    return h * (girl ? 1.1 : 1.5) + cloth;
  });
  for (let k = 0; k < 2; k++) thick = thick.map((t, i) => (next[i].size ? t * 0.5 + ([...next[i]].reduce((s, j) => s + thick[j], 0) / next[i].size) * 0.5 : t));
  verts.forEach((v, i) => { if (!kind[i]) verts[i] = [v[0] + N[i][0] * thick[i], v[1] + N[i][1] * thick[i], v[2] + N[i][2] * thick[i]]; });
  N = normals();

  const bodyCount = verts.length;
  if (girl) {
    // Ponytail
    const c: V = [0, eye[1] + 5, eye[2] - 15.5];
    J.tail = c;
    const rows = 14, cols = 14, first = verts.length, tail = BONES.indexOf("tail");
    for (let r = 0; r <= rows; r++)
      for (let k = 0; k < cols; k++) {
        const t = r / rows, a = (k / cols) * 2 * Math.PI;
        const w = 3.1 * Math.sin((Math.min(1, t * 3.2 + 0.12) * Math.PI) / 2) * (1 - smooth(0.45, 1, t)) + 0.05;
        verts.push([Math.cos(a) * w * 0.95, c[1] - t * 23 + 2.4 * Math.sin(t * 3), c[2] + 2.5 - 5.5 * Math.sin((Math.min(1, t * 2.2) * Math.PI) / 2) + t * 3 + Math.sin(a) * w]);
        N.push(unit([Math.cos(a), 0.15, Math.sin(a)]));
        kind.push(2);
        bones.push(new Map([[headBone, 1 - smooth(0, 0.3, t)], [tail, smooth(0, 0.3, t)]]));
      }
    for (let r = 0; r < rows; r++)
      for (let k = 0; k < cols; k++) {
        const a = first + r * cols + k, b = first + r * cols + ((k + 1) % cols);
        index.push(a, b, a + cols, b, b + cols, a + cols);
      }
  }

  // Shoes, instead of the bare feet
  for (let i = index.length - 3; i >= 0; i -= 3) if ([0, 1, 2].every((k) => index[i + k] < bodyCount && verts[index[i + k]][1] < J.ankleR[1] + 0.4 && Math.abs(verts[index[i + k]][0]) < 30)) index.splice(i, 3);
  for (const s of ["R", "L"]) {
    const ankle = J["ankle" + s], ball = J["toe" + s], dir = unit([ball[0] - ankle[0], 0, ball[2] - ankle[2]]), wide: V = [dir[2], 0, -dir[0]];
    const rows = 26, cols = 24, first = verts.length, ground = floor - 0.6, high = ankle[1] - ground + 2.4;
    const back = -6.2, long = 24, ballAt = dot(sub(ball, ankle), dir);
    const inner = s === "R" ? 1 : -1, foot = BONES.indexOf("foot" + s), toe = BONES.indexOf("toe" + s), shin = BONES.indexOf("shin" + s);
    const at = (r: number, k: number): V => {
      const u = 0.5 - 0.5 * Math.cos((r / rows) * Math.PI), a = (k / cols) * 2 * Math.PI, c = Math.cos(a), h = Math.sin(a);
      const ends = Math.min(1, Math.sqrt(1 - (1 - clamp(u / 0.13)) ** 2), Math.sqrt(1 - (1 - clamp((1 - u) / 0.24)) ** 2));
      const half = (3.5 + 1.15 * smooth(0.3, 0.7, u)) * Math.max(0.02, ends);
      const top = (high * (1 - smooth(0.3, 0.72, u)) + 4.3 * smooth(0.3, 0.72, u) - 0.9 * smooth(0.72, 1, u)) * (0.45 + 0.55 * ends);
      // Narrower toward the top, flat below
      const y = h > 0 ? top * h ** 0.8 : 0, narrow = 1 - 0.16 * (y / high), across = half * Math.sign(c) * Math.abs(c) ** (h > 0 ? 0.75 : 0.5) * narrow;
      const along = back + u * long, curve = 0.7 * smooth(0.4, 1, u) * inner;
      const lift = 0.7 * smooth(0.82, 1, u);
      return [ankle[0] + dir[0] * along + wide[0] * (across + curve), ground + y + lift, ankle[2] + dir[2] * along + wide[2] * (across + curve)];
    };
    for (let r = 0; r <= rows; r++)
      for (let k = 0; k < cols; k++) {
        const p = at(r, k), along = dot(sub(p, ankle), dir), bends = smooth(ballAt - 2.5, ballAt + 2.5, along), leg = 0.5 * smooth(ankle[1] - 1, ankle[1] + 3, p[1]);
        verts.push(p);
        kind.push(3);
        const sin = Math.sin((k / cols) * 2 * Math.PI);
        N.push(sin < -0.01 ? [0, -1, 0] : [0, 0, 0]);
        bones.push(new Map([[foot, (1 - bends) * (1 - leg)], [toe, bends], [shin, leg * (1 - bends)]]));
      }
    const smoothN = new Map<number, V>();
    for (let r = 0; r < rows; r++)
      for (let k = 0; k < cols; k++) {
        const a = first + r * cols + k, b = first + r * cols + ((k + 1) % cols);
        for (const q of [[a, b, a + cols], [b, b + cols, a + cols]]) {
          const e = sub(verts[q[1]], verts[q[0]]), f = sub(verts[q[2]], verts[q[0]]);
          const n: V = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
          index.push(...q);
          for (const p of q) { const old = smoothN.get(p) ?? [0, 0, 0]; smoothN.set(p, [old[0] + n[0], old[1] + n[1], old[2] + n[2]]); }
        }
      }
    smoothN.forEach((n, p) => { if (len(N[p]) < 0.5) N[p] = unit(n); });
  }

  // Muscles: one layer each, 0.5 at the edge and rising inside, so the edge stays smooth between the points
  let calm = N.slice(0, bodyCount);
  for (let k = 0; k < 8; k++) calm = calm.map((n, i) => (next[i]?.size ? unit(mixV(n, average(calm, i), 0.6)) : n));
  const elbow = J.elbowR, hip = J.hipR, knee = J.kneeR, ankle = J.ankleR, soft = 3;
  const along = unit(sub(elbow, arm)), upper = len(sub(elbow, arm)), frontOfArm = unit([-0.35, 0.35, 0.85]);
  /** Rounded "inside all of these", each in units from its edge */
  const all = (...edges: number[]) => { const near = edges.map((e) => Math.max(0, 2.2 - e)); return 2.2 - Math.hypot(...near); };
  const tube = (p: V, a: V, b: V, r: number) => { const d = sub(b, a); const t = clamp(dot(sub(p, a), d) / dot(d, d)); return r - len(sub(p, mixV(a, b, t))); };
  const layers = MUSCLES.map((muscle) => {
    let layer = verts.map((v, i) => {
      if (kind[i] || i >= bodyCount) return 0;
      const p: V = [-Math.abs(v[0]), v[1], v[2]], n: V = [v[0] > 0 ? -calm[i][0] : calm[i][0], calm[i][1], calm[i][2]];
      const x = -p[0], y = p[1], ahead = (n[2] - 0.12) * 7, behind = (-n[2] - 0.12) * 7;
      const armAt = dot(sub(p, arm), along), facing = dot(n, frontOfArm) * 7, onArm = x > half - 3 ? tube(p, mixV(arm, elbow, 0.05), elbow, 9) : -9;
      const down = hip[1] - y, thigh = hip[1] - knee[1], below = knee[1] - y, shin = knee[1] - ankle[1], leg = x < 26 && y < hip[1] + 6 ? 9 : -9;
      const distance = (() => {
        switch (muscle) {
          case "biceps": return all(onArm, armAt - upper * 0.36, upper * 0.93 - armAt, facing - 0.3);
          case "triceps": return all(onArm, armAt - upper * 0.3, upper * 0.92 - armAt, 0.3 - facing);
          case "shoulders": return x > half - 6 ? all(tube(p, [arm[0] + 0.5, arm[1] + 1, arm[2]], mixV(arm, elbow, 0.34), 7.6), upper * 0.44 - armAt, (n[1] + 0.35 + (x - half) * 0.05) * 7) : -9;
          case "chest": return all(half + 0.6 - x, y - (arm[1] - 12 + x * 0.12), arm[1] + 0.6 - y, ahead);
          case "abs": return all(6 - x, y - 1.5, arm[1] - 13.6 - y, ahead);
          case "waist": return x < 20 ? all(x - 5.6, y - 5, arm[1] - 16 - y, (n[2] + 0.45) * 7) : -9;
          case "upper-back": return all(half - x, y - (arm[1] - 19 + x * 0.35), J.neck[1] + 0.5 - y, behind);
          case "lower-back": return all(7.5 - x, y - 5, arm[1] - 21 - y, behind);
          case "glutes": return all(tube(p, [-5.2, 1.6, -5], [-7.2, -2.4, -4], 9.6), (-n[2] + 0.05) * 8);
          case "hips": return all(tube(p, [hip[0] - 5, 5, 0], [hip[0] - 7, -4, 0], 7), (-n[0] - 0.35) * 8);
          case "quads": return all(leg, down - thigh * 0.13 - Math.max(0, 8 - x) * 0.5, thigh * 0.9 - down, (n[2] + 0.08 - Math.max(0, n[0]) * 0.35) * 7);
          case "hamstrings": return all(leg, down - thigh * 0.27, thigh * 0.93 - down, (-n[2] - 0.05) * 7);
          case "inner-thighs": return all(leg, down - thigh * 0.12, thigh * 0.7 - down, (n[0] - 0.42) * 8);
          case "calves": return all(leg, below - shin * 0.08, shin * 0.6 - below, (-n[2] + 0.02) * 7);
          case "neck": return all(9 - x, y - J.neck[1], J.head[1] + 1.5 - y);
        }
      })();
      return clamp(0.5 + distance / (2 * soft));
    });
    for (let k = 0; k < 3; k++) layer = layer.map((v, i) => (next[i]?.size ? v * 0.5 + ([...next[i]].reduce((s, j) => s + layer[j], 0) / next[i].size) * 0.5 : v));
    return layer;
  });

  const gone = verts.map(() => true);
  for (const i of index) gone[i] = false;
  // Points that can touch the floor: the outline of the trunk, head, knees, elbows, hands and shoes
  const probes: number[] = [];
  const cells = new Set<string>();
  const directions: V[] = [];
  for (let i = 0; i < 26; i++) { const y = 1 - (2 * (i + 0.5)) / 26, r = Math.sqrt(1 - y * y), a = i * 2.39996; directions.push([Math.cos(a) * r, y, Math.sin(a) * r]); }
  const main = bones.map((m) => [...m].sort((a, b) => b[1] - a[1])[0]?.[0] ?? headBone);
  BONES.forEach((bone, id) => {
    const list = main.map((b, i) => (b === id && kind[i] !== 2 && !gone[i] ? i : -1)).filter((i) => i >= 0);
    for (const d of directions) {
      const best = list.reduce((a, b) => (a < 0 || dot(verts[b], d) > dot(verts[a], d) ? b : a), -1);
      if (best >= 0 && !cells.has(String(best))) { cells.add(String(best)); probes.push(best); }
    }
  });

  // Pack
  const count = verts.length;
  const header: BodyHeader = { count, triangles: index.length, floor: floor - 0.6, joints: J, probes };
  const pos = new Int16Array(count * 3), nor = new Int8Array(count * 4), bone = new Uint8Array(count * 4), wgt = new Uint8Array(count * 4), paint = new Uint8Array(count * 2);
  for (let i = 0; i < count; i++) {
    for (const d of [0, 1, 2]) { pos[i * 3 + d] = Math.round(verts[i][d] * 256); nor[i * 4 + d] = Math.round(N[i][d] * 127); }
    const list = [...bones[i]].filter((x) => x[1] > 0.004).sort((a, b) => b[1] - a[1]).slice(0, 4);
    const total = list.reduce((s, x) => s + x[1], 0) || 1;
    let left = 255;
    list.forEach(([b, w], k) => { bone[i * 4 + k] = b; const part = k === list.length - 1 ? left : Math.min(left, Math.round((w / total) * 255)); wgt[i * 4 + k] = part; left -= part; });
    if (!list.length) { bone[i * 4] = headBone; wgt[i * 4] = 255; }
    paint[i * 2] = kind[i];
    paint[i * 2 + 1] = Math.round((ear[i] ?? 0) * 255);
  }
  const muscles = Uint8Array.from(layers.flatMap((layer) => layer.map((v) => Math.round(Math.max(0, Math.min(1, v)) * 255))));
  let text = JSON.stringify(header, (_, v) => (typeof v === "number" ? Math.round(v * 1000) / 1000 : v));
  while ((Buffer.byteLength(text) + 4) % 4) text += " ";
  const size4 = Buffer.alloc(4);
  size4.writeUInt32LE(Buffer.byteLength(text));
  const parts = [size4, Buffer.from(text), ...[pos, nor, bone, wgt, paint, muscles, Uint16Array.from(index)].map((a) => { const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength); return Buffer.concat([b, Buffer.alloc((4 - (b.length % 4)) % 4)]); })];
  const file = gzipSync(Buffer.concat(parts), { level: 9 });
  writeFileSync(join("public/body", figure + ".bin"), file);
  console.log(figure, ear.filter(Boolean).length, "ear points,", count, "points", index.length / 3, "triangles", probes.length, "probes", Math.round(file.length / 1024), "KB");
}
build("boy");
build("girl");
