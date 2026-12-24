import { BONES } from "./format";

/** Moves every point with its bones and places it in the picture (the same camera as `project` in pose.ts). */
export const vertexShader = `
precision highp float;
attribute vec3 position;
attribute vec3 normal;
attribute vec4 bone;
attribute vec4 weight;
attribute vec2 paint;
attribute float muscle;
uniform vec4 bones[${BONES.length * 3}];
uniform float unit;
uniform vec4 box;
uniform vec4 camera;
uniform float shadow;
varying vec3 vNormal;
varying vec3 vRest;
varying vec4 vPaint;

void main() {
  vRest = position * unit;
  vec4 p = vec4(vRest, 1.0);
  vec3 at = vec3(0.0);
  vec3 n = vec3(0.0);
  for (int i = 0; i < 4; i++) {
    float w = i == 0 ? weight.x : i == 1 ? weight.y : i == 2 ? weight.z : weight.w;
    int b = int((i == 0 ? bone.x : i == 1 ? bone.y : i == 2 ? bone.z : bone.w) + 0.5) * 3;
    vec4 r0 = bones[b];
    vec4 r1 = bones[b + 1];
    vec4 r2 = bones[b + 2];
    at += w * vec3(dot(r0, p), dot(r1, p), dot(r2, p));
    n += w * vec3(dot(r0.xyz, normal), dot(r1.xyz, normal), dot(r2.xyz, normal));
  }
  vPaint = vec4(paint, muscle, at.y);
  if (shadow > 0.5) {
    at.xz += vec2(-0.10, -0.22) * at.y;
    at.y = 0.0;
  }
  float x = at.x - 100.0;
  float depth = x * camera.y + at.z * camera.x;
  vec2 s = vec2(100.0 + x * camera.x - at.z * camera.y, 157.0 - at.y * camera.z + depth * camera.w);
  n = normalize(n);
  float towards = n.x * camera.y + n.z * camera.x;
  vNormal = vec3(n.x * camera.x - n.z * camera.y, n.y * camera.z - towards * camera.w, towards * camera.z + n.y * camera.w);
  gl_Position = vec4((s.x - box.x) / box.z * 2.0 - 1.0, 1.0 - (s.y - box.y) / box.w * 2.0, -(depth * camera.z + at.y * camera.w) / 500.0, 1.0);
}`;

/** Colors every pixel from its place on the resting body: skin, hair, face, clothes, shoes and the trained muscles. */
export const fragmentShader = `
precision highp float;
varying vec3 vNormal;
varying vec3 vRest;
varying vec4 vPaint;
uniform float shadow;
uniform float girl;
uniform vec4 heights; // neck, knee, ankle, sole
uniform vec3 eye;
uniform vec3 shoulder;
uniform vec3 elbow;
uniform vec4 plain; // equipment: one color
uniform vec3 skin;
uniform vec3 hair;
uniform vec3 top;
uniform vec3 bottom;
uniform vec3 shoe;
uniform vec3 sole;
uniform vec3 muscle;

float over(float edge, float v) { return smoothstep(edge - 0.18, edge + 0.18, v); }

void main() {
  if (shadow > 0.0) { gl_FragColor = vec4(0.0, 0.0, 0.0, shadow); return; }
  vec3 n = normalize(vNormal);
  vec3 color = skin;
  float gloss = 0.08;
  float alpha = 1.0;
  float x = abs(vRest.x);
  vec3 r = vec3(-x, vRest.yz);
  float kind = vPaint.x;
  if (plain.a > 0.0) {
    color = plain.rgb;
    alpha = plain.a;
    gloss = 0.2;
  } else if (kind > 2.5) {
    color = mix(sole, shoe, smoothstep(heights.w + 1.5, heights.w + 1.7, r.y));
    gloss = 0.12;
  } else if (kind > 1.5) {
    color = hair;
    gloss = 0.2;
  } else if (kind > 0.5) {
    float d = length(r.xy - eye.xy);
    color = mix(vec3(0.20, 0.12, 0.08), vec3(0.94, 0.93, 0.91), smoothstep(0.62, 0.72, d));
    color = mix(vec3(0.03), color, smoothstep(0.30, 0.36, d));
    if (r.z < eye.z) color = skin;
    gloss = 0.4;
  } else {
    float torso = 1.0 - step(24.0, x);
    float armAt = dot(r - shoulder, normalize(elbow - shoulder)) / length(elbow - shoulder);
    float onArm = step(-shoulder.x + 2.0, x);
    if (girl < 0.5) {
      float collar = heights.x - 2.4 - 0.45 * (r.z + 3.0) + 0.045 * x * x;
      float bare = over(collar, r.y) * (1.0 - smoothstep(10.2, 10.5, x));
      float sleeve = 1.0 - smoothstep(0.588, 0.612, armAt) * onArm;
      float shirt = over(3.0, r.y) * (1.0 - bare) * (1.0 - step(heights.x + 2.0, r.y)) * sleeve * (1.0 - step(-elbow.x + 2.0, x));
      float shorts = (1.0 - over(3.0, r.y)) * over(heights.y + 11.0, r.y) * torso;
      color = mix(mix(color, top, shirt), bottom, shorts);
      color *= 1.0 - 0.12 * (1.0 - smoothstep(0.0, 0.5, abs(armAt - 0.575) * 20.0)) * shirt * onArm;
    } else {
      float neckline = heights.x - 6.6 + (r.z < -1.0 ? 1.5 : 0.0);
      float edge = mix(neckline, 99.0, smoothstep(6.0, 6.4, x) * (1.0 - smoothstep(11.2, 11.6, x)));
      if (x > 11.4) edge = min(edge, shoulder.y - 6.5 - (x - 9.6) * 0.6);
      float shirt = over(6.5, r.y) * (1.0 - over(edge, r.y)) * (1.0 - step(-shoulder.x + 3.0, x)) * (1.0 - step(heights.x, r.y));
      float leggings = (1.0 - over(6.5, r.y)) * over(heights.z + 6.0, r.y) * torso;
      color = mix(mix(color, top, shirt), bottom, leggings);
    }
    color = mix(color, shoe * 0.92, (1.0 - over(heights.z + 4.2, r.y)) * torso);
    vec3 h = r - eye;
    float front = smoothstep(-10.5, -1.0, h.z);
    float line = girl < 0.5 ? -5.5 + 11.6 * front - 1.5 * front * smoothstep(3.4, 6.0, x) : -5.0 + 11.3 * front - 0.12 * x * front;
    float hairy = smoothstep(line - 0.05, line + 0.35, h.y) * step(-9.0, h.y) * (1.0 - smoothstep(95.0, 125.0, vPaint.y));
    color = mix(color, hair, hairy);
    gloss = mix(gloss, 0.18, hairy);
    float side = h.x + 0.2;
    float brow = (1.0 - smoothstep(0.22, 0.42, abs(h.y - 1.75 + 0.05 * side * side))) * (1.0 - smoothstep(1.7, 2.1, abs(side))) * step(-3.5, h.z);
    color = mix(color, hair, brow * 0.85);
    float mouth = (1.0 - smoothstep(0.35, 0.75, abs(h.y + (girl < 0.5 ? 6.6 : 6.0)))) * (1.0 - smoothstep(1.5, 2.2, x)) * step(-1.5, h.z);
    color = mix(color, vec3(0.62, 0.30, 0.25), mouth * (girl < 0.5 ? 0.35 : 0.6));
    color = mix(color, muscle, smoothstep(0.44, 0.60, vPaint.z) * 0.92);
  }
  vec3 light = normalize(vec3(-0.18, 0.72, 0.74));
  float wrap = clamp((dot(n, light) + 0.35) / 1.35, 0.0, 1.0);
  float sky = 0.5 + 0.5 * n.y;
  vec3 lit = color * (vec3(0.30, 0.31, 0.35) + 0.24 * sky + vec3(0.86, 0.82, 0.76) * wrap * wrap);
  lit += color * pow(1.0 - clamp(n.z, 0.0, 1.0), 3.0) * 0.35 * (0.4 + 0.6 * sky);
  lit += gloss * pow(max(dot(n, normalize(light + vec3(0.0, 0.0, 1.0))), 0.0), 24.0);
  lit *= mix(0.80, 1.0, smoothstep(0.0, 16.0, vPaint.w));
  lit /= 1.0 + max(vec3(0.0), lit - 0.8) * 0.6;
  gl_FragColor = vec4(pow(clamp(lit, 0.0, 1.0), vec3(0.4545)) * alpha, alpha);
}`;
