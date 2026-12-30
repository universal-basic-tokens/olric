// Convert the immutable map to unit vectors once. Orthographic projection
// then only needs a matrix rotation and a visibility test per vertex.
import type { Geometry } from "geojson";
const rad = Math.PI / 180;
// Douglas–Peucker on the unit sphere. Orthographic projection cannot magnify
// the chord error beyond radius * epsilon. At a 500 px radius this is 0.55 px.
export function overviewRing(points: Float64Array) {
  if (points.length < 24) return points;
  const keep = new Uint8Array(points.length / 3);
  keep[0] = 1;
  keep[keep.length - 1] = 1;
  const stack = [0, points.length - 3];
  let count = 2;
  while (stack.length) {
    const end = stack.pop()!,
      start = stack.pop()!;
    const x = points[start],
      y = points[start + 1],
      z = points[start + 2];
    const a = points[end] - x,
      b = points[end + 1] - y,
      c = points[end + 2] - z;
    const len = a * a + b * b + c * c;
    let max = 0.0011 ** 2,
      split = -1;
    for (let j = start + 3; j < end; j += 3) {
      const u = points[j] - x,
        v = points[j + 1] - y,
        w = points[j + 2] - z;
      const t = len
        ? Math.min(1, Math.max(0, (u * a + v * b + w * c) / len))
        : 0;
      const dist = (u - a * t) ** 2 + (v - b * t) ** 2 + (w - c * t) ** 2;
      if (dist > max) {
        max = dist;
        split = j;
      }
    }
    if (split !== -1) {
      keep[split / 3] = 1;
      count++;
      stack.push(start, split, split, end);
    }
  }
  if (count < 4 || count === keep.length) return points;
  const out = new Float64Array(count * 3);
  for (let i = 0, k = 0; i < keep.length; i++)
    if (keep[i]) {
      out[k++] = points[i * 3];
      out[k++] = points[i * 3 + 1];
      out[k++] = points[i * 3 + 2];
    }
  return out;
}
export function prepareGlobe(
  features: { geometry: Geometry; properties: { iso3: string } }[],
) {
  return features.map((f) => {
    const g = f.geometry;
    const rings =
      g.type === "Polygon"
        ? g.coordinates
        : g.type === "MultiPolygon"
          ? g.coordinates.flat()
          : [];
    const full = rings.map((r) => {
      const points = new Float64Array(3 * r.length);
      r.forEach(([lon, lat], i) => {
        const a = lon * rad,
          b = lat * rad,
          h = Math.cos(b);
        points[i * 3] = Math.sin(a) * h;
        points[i * 3 + 1] = Math.sin(b);
        points[i * 3 + 2] = Math.cos(a) * h;
      });
      return points;
    });
    return {
      id: f.properties.iso3,
      rings: full,
      overview: full.map(overviewRing),
    };
  });
}
export function projectGlobe(
  land: ReturnType<typeof prepareGlobe>,
  lon: number,
  lat: number,
  r: number,
  cx: number,
  cy: number,
  fast: boolean,
) {
  const sl = Math.sin(lon * rad),
    cl = Math.cos(lon * rad),
    st = Math.sin(lat * rad),
    ct = Math.cos(lat * rad);
  const paths = new Map<string, Path2D>();
  const threshold = fast ? 1.6 : 0.08;
  for (const { id, rings, overview } of land) {
    const path = new Path2D();
    let visible = false;
    for (const ring of fast && r <= 500 ? overview : rings) {
      let start = -1;
      for (let j = 0; j < ring.length; j += 3) {
        if ((ring[j + 2] * cl - ring[j] * sl) * ct - ring[j + 1] * st >= 0) {
          start = j;
          break;
        }
      }
      if (start < 0) continue;
      let px = 0,
        py = 0,
        pz = 0,
        lx = 0,
        ly = 0,
        exit = 0;
      for (let k = 0; k <= ring.length; k += 3) {
        const j = (k + start) % ring.length;
        const a = ring[j],
          b = ring[j + 1],
          c = ring[j + 2],
          u = c * cl - a * sl;
        const x = a * cl + c * sl,
          y = -b * ct - u * st,
          z = u * ct - b * st;
        if (k === 0) {
          path.moveTo(cx + x * r, cy + y * r);
          lx = x;
          ly = y;
        } else {
          // Join horizon crossings on the limb, never across the face of the globe.
          if (pz >= 0 !== z >= 0) {
            const t = pz / (pz - z),
              angle = Math.atan2(py + (y - py) * t, px + (x - px) * t);
            if (z < 0) {
              exit = angle;
              path.lineTo(cx + r * Math.cos(angle), cy + r * Math.sin(angle));
            } else path.arc(cx, cy, r, exit, angle, Math.sin(angle - exit) < 0);
          }
          if (
            z >= 0 &&
            (pz < 0 ||
              k === ring.length ||
              ((x - lx) ** 2 + (y - ly) ** 2) * r * r > threshold)
          ) {
            path.lineTo(cx + r * x, cy + r * y);
            lx = x;
            ly = y;
          }
        }
        px = x;
        py = y;
        pz = z;
      }
      path.closePath();
      visible = true;
    }
    if (visible) paths.set(id, path);
  }
  return paths;
}

// Precompute parallels and meridians. Only rotate their visible segments.
const curves: Float32Array[] = [];
for (let i = -180; i < 180; i += 15) {
  for (const parallel of [false, true]) {
    if (parallel && Math.abs(i) >= 90) continue;
    const limit = parallel ? 180 : 90,
      vertices = [];
    for (let j = -limit; j <= limit; j += 2) {
      const a = (parallel ? j : i) * rad,
        b = (parallel ? i : j) * rad;
      vertices.push(
        Math.sin(a) * Math.cos(b),
        Math.sin(b),
        Math.cos(a) * Math.cos(b),
      );
    }
    curves.push(Float32Array.from(vertices));
  }
}
export function grid(
  ctx: CanvasRenderingContext2D,
  lon: number,
  lat: number,
  r: number,
  cx: number,
  cy: number,
) {
  const sl = Math.sin(lon * rad),
    cl = Math.cos(lon * rad),
    st = Math.sin(lat * rad),
    ct = Math.cos(lat * rad);
  for (const line of curves) {
    let joined = false;
    for (let j = 0; j < line.length; j += 3) {
      const a = line[j],
        b = line[j + 1],
        c = line[j + 2],
        u = c * cl - a * sl;
      if (u * ct - b * st < 0) {
        joined = false;
        continue;
      }
      const x = cx + (a * cl + c * sl) * r,
        y = cy - (b * ct + u * st) * r;
      if (joined) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
      joined = true;
    }
  }
}
