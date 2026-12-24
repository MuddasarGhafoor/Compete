import type { Figure, Muscle } from "./types";
import { MUSCLES, type BodyHeader } from "./format";

/** The 3D body of a figure, read from public/body/*.bin (made by scripts/build-figures.ts) */
export type Mesh = BodyHeader & {
  figure: Figure;
  /** Positions x 256 */
  position: Int16Array;
  /** Directions x 127, four numbers a point */
  normal: Int8Array;
  bone: Uint8Array;
  weight: Uint8Array;
  /** Two numbers a point: 0 = body, 1 = eye, 2 = ponytail, 3 = shoe; then 255 on the ears */
  paint: Uint8Array;
  muscles: Uint8Array;
  index: Uint16Array;
};

export function readMesh(figure: Figure, buffer: ArrayBuffer): Mesh {
  const size = new DataView(buffer).getUint32(0, true);
  const header: BodyHeader = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, size)));
  let at = 4 + size;
  const next = <T>(bytes: number, make: (at: number) => T): T => { const part = make(at); at += Math.ceil(bytes / 4) * 4; return part; };
  const n = header.count;
  return {
    ...header,
    figure,
    position: next(n * 6, (o) => new Int16Array(buffer, o, n * 3)),
    normal: next(n * 4, (o) => new Int8Array(buffer, o, n * 4)),
    bone: next(n * 4, (o) => new Uint8Array(buffer, o, n * 4)),
    weight: next(n * 4, (o) => new Uint8Array(buffer, o, n * 4)),
    paint: next(n * 2, (o) => new Uint8Array(buffer, o, n * 2)),
    muscles: next(n * MUSCLES.length, (o) => new Uint8Array(buffer, o, n * MUSCLES.length)),
    index: next(header.triangles * 2, (o) => new Uint16Array(buffer, o, header.triangles)),
  };
}

const loading = new Map<Figure, Promise<Mesh>>();

/** Loads a figure's body once and shares it between all pictures on the page. */
export function loadMesh(figure: Figure): Promise<Mesh> {
  let mesh = loading.get(figure);
  if (!mesh) {
    mesh = fetch(`/body/${figure}.bin`).then(async (response) => {
      if (!response.ok || !response.body) throw new Error(`Body not loaded (${response.status})`);
      return readMesh(figure, await new Response(response.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
    });
    // Try again next time when the connection failed.
    mesh.catch(() => loading.delete(figure));
    loading.set(figure, mesh);
  }
  return mesh;
}

/** How much each point belongs to the trained muscles (0-255) */
export function muscleLayer(mesh: Mesh, muscles: Muscle[]): Uint8Array {
  const layer = new Uint8Array(mesh.count);
  for (const muscle of muscles) {
    const start = MUSCLES.indexOf(muscle) * mesh.count;
    for (let i = 0; i < mesh.count; i++) layer[i] = Math.min(255, layer[i] + mesh.muscles[start + i]);
  }
  return layer;
}
