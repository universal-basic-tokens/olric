import { VectorTile } from "@mapbox/vector-tile";
import Pbf from "pbf";
import type { GeoProjection } from "d3-geo";
type Pt = [number, number];
type Tile = { x: number; y: number; z: number; key: string };
type Lines = { level: number; points: Pt[] }[];
const rad = Math.PI / 180;
// Pack vertices once. A negative x sentinel marks the start of a polyline.
export function prepareLines(lines: number[][]) {
  const packed = new Float32Array(
    lines.reduce((n, line) => n + (line.length / 2) * 5, 0),
  );
  let i = 0;
  for (const line of lines)
    for (let j = 0; j < line.length; j += 2) {
      const a = (line[j] * rad) / 1000,
        b = (line[j + 1] * rad) / 1000;
      packed[i++] = Math.cos(b) * Math.sin(a);
      packed[i++] = Math.sin(b);
      packed[i++] = Math.cos(b) * Math.cos(a);
      packed[i++] = line[j] / 1000 + (j === 0 ? -400 : 0);
      packed[i++] = line[j + 1] / 1000;
    }
  return packed;
}
export function strokeRegions(
  ctx: CanvasRenderingContext2D,
  lines: Float32Array,
  p: GeoProjection,
  globe: boolean,
  zoom: number,
  moving = false,
) {
  const [lon, lat] = p.rotate(),
    [cx, cy] = p.translate(),
    r = p.scale();
  const sl = Math.sin(lon * rad),
    cl = Math.cos(lon * rad),
    st = Math.sin(lat * rad),
    ct = Math.cos(lat * rad);
  ctx.beginPath();
  // Orthographic maps are centered on the canvas. Reject only segments
  // wholly outside one edge, preserving both endpoints of crossing lines.
  const clip = globe && r > Math.max(cx, cy);
  const outside = (x: number, y: number) =>
    (x < -4 ? 1 : x > 2 * cx + 4 ? 2 : 0) |
    (y < -4 ? 4 : y > 2 * cy + 4 ? 8 : 0);
  let lastSide = 0,
    penDown = false;
  let joined = false,
    lastX = 0,
    lastY = 0;
  for (let j = 0; j < lines.length; j += 5) {
    const start = lines[j + 3] < -180;
    let x: number, y: number;
    if (globe) {
      const a = lines[j],
        b = lines[j + 1],
        c = lines[j + 2],
        u = c * cl - a * sl;
      if (u * ct - b * st < 0) {
        joined = false;
        continue;
      }
      x = cx + r * (a * cl + c * sl);
      y = cy - r * (b * ct + u * st);
    } else {
      const pt = p([lines[j + 3] + (start ? 400 : 0), lines[j + 4]]);
      if (!pt) continue;
      [x, y] = pt;
    }
    if (clip) {
      const side = outside(x, y);
      if (start || !joined || (side & lastSide) !== 0) penDown = false;
      else {
        if (!penDown) ctx.moveTo(lastX, lastY);
        ctx.lineTo(x, y);
        penDown = true;
      }
      lastX = x;
      lastY = y;
      lastSide = side;
      joined = true;
      continue;
    }
    if (start || !joined) ctx.moveTo(x, y);
    else {
      // Keep endpoints, but skip subpixel interior segments during rotation.
      if (
        moving &&
        globe &&
        j + 5 < lines.length &&
        lines[j + 8] >= -180 &&
        (x - lastX) ** 2 + (y - lastY) ** 2 < 2.25
      )
        continue;
      ctx.lineTo(x, y);
    }
    lastX = x;
    lastY = y;
    joined = true;
  }
  ctx.strokeStyle =
    zoom < 1.45 ? "rgba(246,252,255,.40)" : "rgba(250,253,255,.72)";
  ctx.lineWidth = zoom < 1.45 ? 0.55 : Math.min(1.25, 0.65 + zoom * 0.028);
  ctx.stroke();
}
export function visibleTiles(
  p: GeoProjection,
  width: number,
  height: number,
): Tile[] {
  if (!p.invert) return [];
  const center = p.invert([width / 2, height / 2]);
  if (!center) return [];
  const z = Math.min(
    13,
    Math.floor(
      Math.log2(
        (2 * Math.PI * p.scale() * Math.abs(Math.cos(center[1] * rad))) / 190,
      ),
    ),
  );
  if (z < 9) return [];
  const n = 2 ** z;
  let left = Infinity,
    right = -Infinity,
    top = Infinity,
    bottom = -Infinity;
  for (let i = 0; i <= 4; i++)
    for (let j = 0; j <= 4; j++) {
      const pt = p.invert([(width * i) / 4, (height * j) / 4]);
      if (!pt || Math.abs(pt[1]) > 85.05113) continue;
      const lon = pt[0] + 360 * Math.round((center[0] - pt[0]) / 360);
      const x = Math.floor((n * (lon + 180)) / 360),
        y = Math.floor(
          (n * (1 - Math.asinh(Math.tan(pt[1] * rad)) / Math.PI)) / 2,
        );
      left = Math.min(x, left);
      right = Math.max(x, right);
      top = Math.min(y, top);
      bottom = Math.max(y, bottom);
    }
  const tiles: Tile[] = [];
  if (!Number.isFinite(left) || (right - left + 1) * (bottom - top + 1) > 60)
    return [];
  for (let i = left; i <= right; i++)
    for (let y = top; y <= bottom; y++) {
      const x = (i + n) % n;
      tiles.push({ x, y, z, key: [z, x, y].join("/") });
    }
  return tiles.sort(
    (a, b) =>
      Math.abs(a.x - (left + right) / 2) +
      Math.abs(a.y - (top + bottom) / 2) -
      Math.abs(b.x - (left + right) / 2) -
      Math.abs(b.y - (top + bottom) / 2),
  );
}
let template: Promise<string> | undefined;
async function source() {
  if (!template)
    template = fetch("https://tiles.openfreemap.org/planet", {
      referrerPolicy: "no-referrer",
    })
      .then((r) => r.json())
      .then((j) => {
        const url = String(j.tiles[0]);
        if (!url.startsWith("https://tiles.openfreemap.org/planet/"))
          throw Error("Tile source");
        return url;
      })
      .catch((e) => {
        template = undefined;
        throw e;
      });
  return template;
}
export function decodeTile(bytes: ArrayBuffer, t: Tile) {
  const layers = new VectorTile(new Pbf(new Uint8Array(bytes))).layers;
  const layer = layers.boundary;
  const lines: Lines = [];
  const towns: Place[] = [];
  for (let i = 0; i < (layers.place?.length ?? 0); i++) {
    const f = layers.place.feature(i);
    if (
      f.type !== 1 ||
      ![
        "city",
        "town",
        "village",
        "suburb",
        "hamlet",
        "neighbourhood",
      ].includes(String(f.properties.class))
    )
      continue;
    const g = f.toGeoJSON(t.x, t.y, t.z).geometry;
    if (g.type === "Point" && f.properties.name)
      towns.push([
        g.coordinates[0],
        g.coordinates[1],
        String(f.properties.name),
        0,
      ]);
  }
  if (!layer) return { lines, towns };
  for (let i = 0; i < layer.length; i++) {
    const f = layer.feature(i),
      level = Number(f.properties.admin_level);
    if (
      f.type !== 2 ||
      !(level >= 3 && level <= 11) ||
      Number(f.properties.maritime) === 1
    )
      continue;
    const g = f.toGeoJSON(t.x, t.y, t.z).geometry;
    if (g.type === "LineString")
      lines.push({ level, points: g.coordinates as Pt[] });
    if (g.type === "MultiLineString")
      for (const points of g.coordinates)
        lines.push({ level, points: points as Pt[] });
  }
  return { lines, towns };
}
// Only boundary lines are retained. No feature participates in country hit-testing.
export class BoundaryTiles {
  cache = new Map<string, { lines: Lines; towns: Place[] }>();
  private key = "";
  private timer = 0;
  private controller?: AbortController;
  stop() {
    window.clearTimeout(this.timer);
    this.controller?.abort();
    this.key = "";
  }
  request(tiles: Tile[], invalidate: () => void) {
    const next = tiles.map((t) => t.key).join(",");
    if (this.key === next) return;
    this.stop();
    this.key = next;
    if (!tiles.length) return;
    const controller = (this.controller = new AbortController());
    this.timer = window.setTimeout(async () => {
      try {
        const url = await source();
        const missing = tiles.filter((t) => !this.cache.has(t.key));
        let failed = false;
        const run = async () => {
          while (missing.length && !controller.signal.aborted) {
            const t = missing.shift()!;
            try {
              const response = await fetch(url.replace("{z}/{x}/{y}", t.key), {
                signal: controller.signal,
                referrerPolicy: "no-referrer",
              });
              if (!response.ok && response.status !== 204)
                throw Error("Tile response");
              const data = await response.arrayBuffer();
              if (controller.signal.aborted) return;
              this.cache.set(
                t.key,
                data.byteLength
                  ? decodeTile(data, t)
                  : { lines: [], towns: [] },
              );
              if (this.cache.size > 110)
                for (const id of this.cache.keys())
                  if (!tiles.some((tile) => tile.key === id)) {
                    this.cache.delete(id);
                    break;
                  }
              invalidate();
            } catch {
              failed = true;
            }
          }
        };
        await Promise.all(Array.from({ length: 4 }, run));
        if (failed && !controller.signal.aborted) this.key = "";
      } catch {
        if (!controller.signal.aborted) this.key = "";
      }
    }, 320);
  }
  draw(ctx: CanvasRenderingContext2D, p: GeoProjection, tiles: Tile[]) {
    for (const local of [false, true]) {
      ctx.beginPath();
      for (const t of tiles)
        for (const { level, points } of this.cache.get(t.key)?.lines ?? []) {
          if (level >= 7 !== local) continue;
          let prev = NaN;
          for (const point of points) {
            const xy = p(point);
            if (!xy) continue;
            if (!(Math.abs(prev - point[0]) < 180)) ctx.moveTo(...xy);
            else ctx.lineTo(...xy);
            prev = point[0];
          }
        }
      ctx.lineWidth = local ? 0.95 : 1.5;
      ctx.strokeStyle = local ? "#142b467d" : "#102846a6";
      ctx.stroke();
      ctx.lineWidth = local ? 0.55 : 0.85;
      ctx.strokeStyle = local ? "#ffffffba" : "#ffffffef";
      ctx.stroke();
    }
  }
}
export type Place = [number, number, string, number];
export function drawNames(
  ctx: CanvasRenderingContext2D,
  p: GeoProjection,
  globe: boolean,
  places: Place[],
  width: number,
  height: number,
  more: Place[],
) {
  const [lon, lat] = p.rotate();
  const z = Math.log2((p.scale() * Math.PI * 2) / 240);
  const seen = new Set<string>();
  const occupied: number[][] = [];
  ctx.save();
  ctx.font = '500 11px "Inter Variable", sans-serif';
  ctx.lineJoin = "round";
  ctx.lineWidth = 2.5;
  ctx.textBaseline = "middle";
  function label([x, y, name, rank]: Place) {
    if (rank > z || seen.has(name)) return;
    if (
      globe &&
      Math.cos(y * rad) * Math.cos(lat * rad) * Math.cos((lon + x) * rad) -
        Math.sin(y * rad) * Math.sin(lat * rad) <
        0.2
    )
      return;
    const pos = p([x, y]);
    if (!pos) return;
    const [a, b] = pos;
    if (a < 6 || a >= width - 30 || b < 28 || b > height - 22) return;
    const end = a + ctx.measureText(name).width + 13;
    if (
      end > width ||
      occupied.some(
        ([left, right, top]) =>
          Math.abs(top - b) < 19 && left < end && a < right,
      )
    )
      return;
    occupied.push([a, end, b]);
    seen.add(name);
    ctx.strokeStyle = "#07192d99";
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(a, b, 1.8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fill();
    ctx.strokeText(name, a + 6, b);
    ctx.fillText(name, a + 6, b);
  }
  for (const town of places) label(town);
  for (const town of more) label(town);
  ctx.restore();
}
