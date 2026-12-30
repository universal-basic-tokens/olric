// Public-domain Natural Earth 1:10m internal administrative boundaries.
import fs from "node:fs";
const src =
  "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_admin_1_states_provinces_lines.geojson";
const { features } = process.argv[2]
  ? JSON.parse(fs.readFileSync(process.argv[2]))
  : await (await fetch(src)).json();
function simplify(a, epsilon) {
  const keep = new Set([0, a.length - 1]);
  function split(lo, hi) {
    const [x, y] = a[lo],
      dx = a[hi][0] - x,
      dy = a[hi][1] - y,
      d = dx * dx + dy * dy;
    let limit = epsilon * epsilon,
      p = -1;
    for (let i = lo + 1; i < hi; i++) {
      const u = a[i][0] - x,
        v = a[i][1] - y,
        t = d ? Math.max(0, Math.min(1, (dx * u + dy * v) / d)) : 0;
      const dist = (u - t * dx) ** 2 + (v - t * dy) ** 2;
      if (dist > limit) {
        limit = dist;
        p = i;
      }
    }
    if (p >= 0) {
      keep.add(p);
      split(lo, p);
      split(p, hi);
    }
  }
  split(0, a.length - 1);
  return a
    .filter((_, i) => keep.has(i))
    .flatMap((pt) => pt.slice(0, 2).map((v) => Math.round(v * 1000)));
}
for (const [key, epsilon] of [
  ["regions", 0.09],
  ["regions-fine", 0.008],
]) {
  const lines = [];
  for (const f of features) {
    if (!f.geometry || f.properties.FEATURECLA.includes("indicator")) continue;
    for (const line of f.geometry.type === "MultiLineString"
      ? f.geometry.coordinates
      : [f.geometry.coordinates]) {
      if (line.length < 2) continue;
      const points = simplify(line, epsilon);
      if (
        key === "regions" &&
        points.length === 4 &&
        Math.hypot(points[2] - points[0], points[3] - points[1]) < 250
      )
        continue;
      lines.push(points);
    }
  }
  fs.writeFileSync("public/data/" + key + ".json", JSON.stringify(lines));
  console.log(
    key,
    lines.length,
    lines.reduce((n, l) => n + l.length / 2, 0),
  );
}
const places = process.argv[3]
  ? JSON.parse(fs.readFileSync(process.argv[3]))
  : await (
      await fetch(
        src.replace(
          "admin_1_states_provinces_lines",
          "populated_places_simple",
        ),
      )
    ).json();
const trNames = {
  Istanbul: "İstanbul",
  Icel: "Mersin",
  Corum: "Çorum",
  Afyon: "Afyonkarahisar",
  Samandagi: "Samandağ",
  Elâzığ: "Elazığ",
};
const names = places.features
  .filter((f) => f.geometry && f.properties.name)
  .sort((a, b) => b.properties.pop_max - a.properties.pop_max)
  .map((f) => [
    ...f.geometry.coordinates.slice(0, 2).map((n) => Number(n.toFixed(4))),
    f.properties.adm0_a3 === "TUR"
      ? trNames[f.properties.name] || f.properties.name
      : f.properties.name,
    f.properties.min_zoom ?? 7,
  ]);
fs.writeFileSync("public/data/places.json", JSON.stringify(names));
