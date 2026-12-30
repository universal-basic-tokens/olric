import { useEffect, useRef } from "react";
import type { Language } from "../types";

const bodies = [
  [0.084, 0.18, 0.039, 210, 125, 90],
  [0.889, 0.835, 0.054, 207, 184, 147],
  [0.783, 0.072, 0.023, 114, 163, 204],
  [0.23, 0.79, 0.032, 206, 164, 110],
  [0.72, 0.88, 0.019, 120, 204, 198],
  [0.33, 0.17, 0.014, 154, 149, 142],
  [0.88, 0.41, 0.013, 204, 204, 195],
];
const names = {
  tr: [
    "Mars",
    "Satürn",
    "Neptün",
    "Jüpiter",
    "Uranüs",
    "Venüs",
    "Merkür",
    "Dünya’ya dön",
    "Samanyolu",
    "Güneş Sistemi",
  ],
  en: [
    "Mars",
    "Saturn",
    "Neptune",
    "Jupiter",
    "Uranus",
    "Venus",
    "Mercury",
    "Return to Earth",
    "Milky Way",
    "Solar System",
  ],
  de: [
    "Mars",
    "Saturn",
    "Neptun",
    "Jupiter",
    "Uranus",
    "Venus",
    "Merkur",
    "Zur Erde",
    "Milchstraße",
    "Sonnensystem",
  ],
  es: [
    "Marte",
    "Saturno",
    "Neptuno",
    "Júpiter",
    "Urano",
    "Venus",
    "Mercurio",
    "Volver a la Tierra",
    "Vía Láctea",
    "Sistema solar",
  ],
};
export type Target = { x: number; y: number; r: number; id: number };
export const spaceText = (lang: Language) => names[lang];
function random(seed: number) {
  return () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
function planet(id: number) {
  const surface = document.createElement("canvas");
  surface.width = surface.height = 192;
  const ctx = surface.getContext("2d")!,
    im = ctx.createImageData(192, 192),
    rand = random(56 + id);
  const base = bodies[id].slice(3);
  for (let y = 0; y < 192; y++)
    for (let x = 0; x < 192; x++) {
      const u = (x - 95.5) / 96,
        v = (y - 95.5) / 96,
        d = 1 - u * u - v * v;
      if (d < 0) continue;
      const z = Math.sqrt(d),
        i = 4 * (y * 192 + x);
      const lat = v + 0.06 * Math.sin(u * 3) + 0.07 * z;
      const bands =
        id === 3 || id === 1
          ? Math.sin(lat * 33) * 0.12 +
            Math.sin(lat * 83) * 0.07 +
            Math.sin(lat * 17) * 0.1
          : Math.sin(u * 8 + v * 12 + Math.sin(12 * v + z * 9)) * 0.055;
      const light = Math.max(0, -u * 0.78 - v * 0.42 + z * 0.44);
      const texture = 1 + bands + (rand() - 0.5) * (id === 0 ? 0.21 : 0.07);
      for (let k = 0; k < 3; k++)
        im.data[i + k] =
          [7, 16, 29][k] +
          base[k] * texture * (0.065 + 0.95 * light) +
          Math.pow(1 - z, 4) * (light + 0.12) * 65;
      im.data[i + 3] = 255;
    }
  ctx.putImageData(im, 0, 0);
  return surface;
}
function galaxy() {
  const c = document.createElement("canvas");
  c.width = 1600;
  c.height = 1100;
  const g = c.getContext("2d")!,
    rand = random(85);
  g.translate(800, 550);
  g.rotate(-0.32);
  g.scale(1, 0.56);
  g.globalCompositeOperation = "lighter";
  const colors = ["#81acf6", "#cbdfff", "#a99be2", "#f6d4ae"];
  for (let i = 0; i < 82000; i++) {
    const r = Math.pow(rand(), 1.16) * 735,
      theta =
        ((i % 4) * Math.PI) / 2 +
        Math.log(1 + r * 0.016) * 2.55 +
        (rand() + rand() + rand() - 1.5) * 0.32;
    const spread = (rand() + rand() + rand() - 1.5) * (23 + r * 0.08);
    const x = Math.cos(theta) * r + spread,
      y = Math.sin(theta) * r + (rand() - 0.5) * (32 + r * 0.06);
    const size = rand() < 0.019 ? 3.6 : rand() * 1.7 + 0.55;
    g.fillStyle = r < 100 ? colors[3] : colors[Math.floor(rand() * 3)];
    g.globalAlpha = Math.pow(1 - r / 750, 0.76) * (0.11 + rand() * 0.67);
    g.fillRect(x, y, size, size * 1.6);
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalAlpha = 0.53;
  g.filter = "blur(9px)";
  g.drawImage(c, 0, 0);
  return c;
}
export function Space({
  zoom,
  hits,
}: {
  zoom: number;
  hits: React.MutableRefObject<Target[]>;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const cache = useRef<{
    planets: HTMLCanvasElement[];
    galaxy?: HTMLCanvasElement;
  }>({ planets: [] });
  useEffect(() => {
    const canvas = ref.current!,
      ctx = canvas.getContext("2d")!;
    const draw = () => {
      const w = canvas.clientWidth,
        h = canvas.clientHeight,
        m = Math.min(w, h),
        dpr = Math.min(devicePixelRatio, 2);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.scale(dpr, dpr);
      hits.current = [];
      const far = Math.max(0, Math.min(1, Math.log(0.3 / zoom) / 2.3));
      if (far > 0) {
        const img = (cache.current.galaxy ??= galaxy());
        const size = Math.min(w * 1.15, h * 1.62) * (2.3 - 1.33 * far);
        ctx.globalAlpha = Math.min(1, far * 1.9);
        ctx.drawImage(
          img,
          (w - size) / 2,
          (h - size * 0.6875) / 2,
          size,
          size * 0.6875,
        );
      }
      if (zoom < 0.07 || zoom > 1.65) return;
      const t = Math.max(0, Math.min(1, (1 - zoom) / 0.63));
      const shrink = Math.min(1, zoom / 0.26);
      ctx.globalAlpha = Math.min(1, (1.65 - zoom) * 1.16, shrink);
      if (t > 0.12) {
        ctx.save();
        ctx.translate(w / 2, h / 2);
        ctx.rotate(-0.21);
        ctx.strokeStyle = "#9dbbd33a";
        ctx.lineWidth = 0.75;
        for (let i = 0; i < 5; i++) {
          ctx.beginPath();
          ctx.ellipse(
            0,
            0,
            w * (0.24 + 0.085 * i) * shrink,
            h * (0.25 + 0.068 * i) * shrink,
            0,
            0,
            Math.PI * 2,
          );
          ctx.stroke();
        }
        ctx.restore();
      }
      bodies.forEach(([px, py, pr], id) => {
        if (id > 2 && t < 0.25) return;
        const x = w * (0.5 + (px - 0.5) * shrink * (1 - 0.18 * t)),
          y = h * (0.5 + (py - 0.5) * shrink);
        const r = m * pr * (0.84 + t * 0.78) * shrink;
        const img = (cache.current.planets[id] ??= planet(id));
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(id === 1 ? -0.37 : 0.18);
        const ring = (front: boolean) => {
          for (let k = 0; k < 22; k++) {
            ctx.beginPath();
            ctx.strokeStyle =
              k === 14 ? "#192333" : k % 4 === 0 ? "#f0dab0" : "#b8a080";
            ctx.lineWidth = r * 0.035;
            ctx.ellipse(
              0,
              0,
              r * (1.25 + k * 0.04),
              r * (0.28 + k * 0.009),
              0,
              front ? 0 : Math.PI,
              front ? Math.PI : 2 * Math.PI,
            );
            ctx.stroke();
          }
        };
        if (id === 1) ring(false);
        ctx.drawImage(img, -r, -r, r * 2, r * 2);
        if (id === 1) ring(true);
        ctx.restore();
        hits.current.push({
          x,
          y,
          r: Math.max(13, r * (id === 1 ? 1.45 : 1)),
          id,
        });
      });
    };
    const observer = new ResizeObserver(draw);
    observer.observe(canvas);
    draw();
    return () => observer.disconnect();
  }, [zoom, hits]);
  return <canvas className="cosmos" ref={ref} aria-hidden="true" />;
}
