import type { Figure, Motion } from "./types";
import { muscleLayer, type Mesh } from "./mesh";
import { cameraOf, pictureBox, solve } from "./pose";
import { drawProps, type PropColor } from "./props";
import { fragmentShader, vertexShader } from "./shaders";
import type { V } from "./vector";

const color = (hex: string): V => [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2) as V;
const body = { skin: color("#d3a07c"), shoe: color("#f1eee8"), sole: color("#b9b3a8"), muscle: color("#ee4a2c") };
const clothes: Record<Figure, { light: Record<string, V>; dark: Record<string, V> }> = {
  boy: {
    light: { hair: color("#33241d"), top: color("#2f7a59"), bottom: color("#2f3a46") },
    dark: { hair: color("#4a352a"), top: color("#3a8f6a"), bottom: color("#566a7c") },
  },
  girl: {
    light: { hair: color("#33241d"), top: color("#8f83c4"), bottom: color("#3a3650") },
    dark: { hair: color("#523b2e"), top: color("#9d91d2"), bottom: color("#6d6795") },
  },
};
const equipment: Record<PropColor, [V, number]> = {
  wood: [color("#c99f6c"), 1], legs: [color("#6d655c"), 1], handle: [color("#a8a49d"), 1], weight: [color("#4a4d54"), 1], band: [color("#e0983a"), 1], wall: [color("#b9b2a6"), 0.42],
};
const attributes = ["position", "normal", "bone", "weight", "paint", "muscle"];

type Loaded = { buffers: Record<string, WebGLBuffer>; muscles: string };

/** One 3D canvas draws all the figures on a page; each picture gets a copy. */
export class Stage {
  canvas = document.createElement("canvas");
  private gl: WebGLRenderingContext;
  private program!: WebGLProgram;
  private places = new Map<string, WebGLUniformLocation | null>();
  private meshes = new Map<Mesh, Loaded>();
  private shapes!: WebGLBuffer;
  lost = false;

  constructor() {
    const gl = this.canvas.getContext("webgl", { antialias: true, alpha: true, premultipliedAlpha: true });
    if (!gl || gl.getParameter(gl.MAX_VERTEX_UNIFORM_VECTORS) < 200) throw new Error("No 3D drawing in this browser");
    this.gl = gl;
    this.prepare();
    this.canvas.addEventListener("webglcontextlost", (event) => { event.preventDefault(); this.lost = true; });
    this.canvas.addEventListener("webglcontextrestored", () => { this.meshes.clear(); this.places.clear(); this.prepare(); this.lost = false; });
  }

  private prepare() {
    const { gl } = this, program = gl.createProgram()!;
    for (const [type, source] of [[gl.VERTEX_SHADER, vertexShader], [gl.FRAGMENT_SHADER, fragmentShader]] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    attributes.forEach((name, i) => gl.bindAttribLocation(program, i, name));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(program) || "Shader error");
    this.program = program;
    this.shapes = gl.createBuffer()!;
  }

  private at(name: string) {
    if (!this.places.has(name)) this.places.set(name, this.gl.getUniformLocation(this.program, name));
    return this.places.get(name)!;
  }

  private load(mesh: Mesh): Loaded {
    const { gl } = this;
    let loaded = this.meshes.get(mesh);
    if (!loaded) {
      const buffers: Record<string, WebGLBuffer> = {};
      for (const name of [...attributes, "index"]) buffers[name] = gl.createBuffer()!;
      for (const name of ["position", "normal", "bone", "weight", "paint"] as const) { gl.bindBuffer(gl.ARRAY_BUFFER, buffers[name]); gl.bufferData(gl.ARRAY_BUFFER, mesh[name], gl.STATIC_DRAW); }
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffers.index);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.index, gl.STATIC_DRAW);
      loaded = { buffers, muscles: "-" };
      this.meshes.set(mesh, loaded);
    }
    return loaded;
  }

  /** Draws one moment of an exercise in the top left corner of `canvas`, `width` x `height` pixels. */
  draw(mesh: Mesh, motion: Motion, time: number, width: number, height: number, dark: boolean, box = pictureBox(mesh, motion)) {
    const { gl, canvas } = this;
    // The canvas only grows, so pictures of different sizes don't keep making new ones.
    if (canvas.width < width || canvas.height < height) { canvas.width = Math.max(canvas.width, width); canvas.height = Math.max(canvas.height, height); }
    const solved = solve(mesh, motion, time);
    gl.viewport(0, canvas.height - height, width, height);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(0, canvas.height - height, width, height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(this.program);

    const { yaw, tilt } = cameraOf(motion);
    gl.uniform4f(this.at("camera"), Math.cos(yaw), Math.sin(yaw), Math.cos(tilt), Math.sin(tilt));
    const [x, y, w, h] = box, scale = Math.max(w / width, h / height);
    gl.uniform4f(this.at("box"), x - (width * scale - w) / 2, y - (height * scale - h) / 2, width * scale, height * scale);
    const J = mesh.joints;
    gl.uniform4f(this.at("heights"), J.neck[1], J.kneeR[1], J.ankleR[1], mesh.floor);
    gl.uniform3fv(this.at("eye"), J.eyeR);
    gl.uniform3fv(this.at("shoulder"), J.armR);
    gl.uniform3fv(this.at("elbow"), J.elbowR);
    gl.uniform1f(this.at("girl"), mesh.figure === "girl" ? 1 : 0);
    for (const [name, value] of Object.entries({ ...body, ...clothes[mesh.figure][dark ? "dark" : "light"] })) gl.uniform3fv(this.at(name), value);

    const { buffers, ...rest } = this.load(mesh), wanted = (motion.muscles ?? []).join();
    if (rest.muscles !== wanted) {
      gl.bindBuffer(gl.ARRAY_BUFFER, buffers.muscle);
      gl.bufferData(gl.ARRAY_BUFFER, muscleLayer(mesh, motion.muscles ?? []), gl.DYNAMIC_DRAW);
      this.meshes.set(mesh, { buffers, muscles: wanted });
    }
    const layout: [string, number, number, boolean][] = [["position", 3, gl.SHORT, false], ["normal", 4, gl.BYTE, true], ["bone", 4, gl.UNSIGNED_BYTE, false], ["weight", 4, gl.UNSIGNED_BYTE, true], ["paint", 2, gl.UNSIGNED_BYTE, false], ["muscle", 1, gl.UNSIGNED_BYTE, true]];
    layout.forEach(([name, size, type, normalized], i) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, buffers[name]);
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, size, type, normalized, 0, 0);
    });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffers.index);
    gl.uniform4fv(this.at("bones"), solved.bones);
    gl.uniform1f(this.at("unit"), 1 / 256);
    gl.uniform4f(this.at("plain"), 0, 0, 0, 0);

    const parts = drawProps(motion.props ?? [], solved), shade = dark ? 0.4 : 0.13;
    const drawBody = () => gl.drawElements(gl.TRIANGLES, mesh.triangles, gl.UNSIGNED_SHORT, 0);
    // The shadow is the whole figure pressed flat on the floor.
    gl.disable(gl.DEPTH_TEST);
    gl.uniform1f(this.at("shadow"), shade);
    drawBody();
    gl.uniform1f(this.at("shadow"), 0);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    drawBody();
    gl.disable(gl.CULL_FACE);

    if (!parts.length) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.shapes);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(parts.flatMap((part) => part.points)), gl.DYNAMIC_DRAW);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
    for (const i of [2, 3, 4, 5]) gl.disableVertexAttribArray(i);
    gl.vertexAttrib4f(2, 0, 0, 0, 0);
    gl.vertexAttrib4f(3, 1, 0, 0, 0);
    gl.vertexAttrib2f(4, 0, 0);
    gl.vertexAttrib1f(5, 0);
    gl.uniform4fv(this.at("bones"), [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]);
    gl.uniform1f(this.at("unit"), 1);
    let start = 0;
    for (const { color: name, points } of parts) {
      const count = points.length / 6, [rgb, alpha] = equipment[name];
      if (name === "wall") {
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      }
      gl.uniform4f(this.at("plain"), ...rgb, dark && name === "wall" ? 0.22 : alpha);
      gl.drawArrays(gl.TRIANGLES, start, count);
      gl.disable(gl.BLEND);
      start += count;
    }
  }
}

let stage: Stage | null | undefined;
/** The shared 3D canvas, or null when this browser can't draw in 3D */
export function getStage(): Stage | null {
  if (stage === undefined) {
    try { stage = new Stage(); } catch { stage = null; }
  }
  return stage;
}
