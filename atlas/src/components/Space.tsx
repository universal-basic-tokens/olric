import { memo, useLayoutEffect, useRef } from "react";
import type { Language } from "../types";
import galaxy from "../space/galaxy.webp?no-inline";
import phase from "../space/phase.webp?no-inline";
import rings from "../space/rings.webp?no-inline";
import p0 from "../space/body0.webp?no-inline";
import p1 from "../space/body1.webp?no-inline";
import p2 from "../space/body2.webp?no-inline";
import p3 from "../space/body3.webp?no-inline";
import p4 from "../space/body4.webp?no-inline";
import p5 from "../space/body5.webp?no-inline";
import p6 from "../space/body6.webp?no-inline";
import p7 from "../space/body7.webp?no-inline";
import earthTexture from "../space/earth.webp?no-inline";
const bodies = [p0, p1, p2, p3, p4, p5, p6, p7, earthTexture];
// Semi-major axis, starting angle, seconds per orbit, radius in overview.
// The distances and periods are compressed to keep the inner planets readable.
const paths = [
  [0.255, 3.79, 116, 0.023],
  [0.365, 0.735, 205, 0.039],
  [0.485, 5.43, 310, 0.023],
  [0.31, 2.21, 155, 0.05],
  [0.423, 1.41, 258, 0.026],
  [0.146, 4.21, 69, 0.019],
  [0.094, -0.12, 44, 0.012],
  [0, 0, 1, 0.057],
  [0.196, 2.95, 87, 0.026],
];
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
function smooth(a: number, b: number, v: number) {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
}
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

export const Space = memo(function Space({
  zoom,
  hits,
  earth,
  active,
  reduced,
  selected,
  tag,
}: {
  zoom: number;
  hits: React.MutableRefObject<Target[]>;
  earth: React.RefObject<HTMLCanvasElement | null>;
  active: boolean;
  reduced: boolean;
  selected?: number;
  tag: React.RefObject<HTMLSpanElement | null>;
}) {
  const root = useRef<HTMLDivElement>(null);
  const state = useRef({ distance: 0, clock: 0, velocity: 0 });
  useLayoutEffect(() => {
    const scene = root.current!,
      globe = earth.current!;
    const layers = Array.from(scene.querySelectorAll<HTMLElement>(".orb"));
    const shadows = layers.map((el) => el.querySelector<HTMLElement>(".phase"));
    const disc = scene.querySelector<HTMLElement>(".disc")!;
    const tracks = scene.querySelector<SVGElement>(".tracks")!;
    const stardust = scene.querySelector<HTMLElement>(".dust")!;
    const camera = state.current;
    const goal = Math.max(0, -Math.log(zoom));
    let w = scene.clientWidth,
      h = scene.clientHeight,
      frame = 0,
      prev = performance.now(),
      lastPaint = -Infinity,
      paintedDistance = -1;
    const draw = (now: number) => {
      frame = 0;
      const dt = Math.min(0.06, (now - prev) / 1000);
      prev = now;
      // Exact critically damped spring in logarithmic distance. Keep velocity on retarget.
      const speed = 7.4,
        delta = camera.distance - goal,
        impulse = camera.velocity + speed * delta,
        decay = Math.exp(-speed * dt);
      camera.distance = goal + (delta + impulse * dt) * decay;
      camera.velocity = (camera.velocity - speed * impulse * dt) * decay;
      if (
        reduced ||
        !active ||
        zoom > 1 ||
        (Math.abs(camera.distance - goal) < 0.0007 &&
          Math.abs(camera.velocity) < 0.006)
      ) {
        camera.distance = goal;
        camera.velocity = 0;
      }
      const traveling = camera.distance !== goal;
      const running = active && !reduced && zoom < 1.65 && goal < 2.94;
      if (running) camera.clock += dt;
      if (traveling || running) frame = requestAnimationFrame(draw);
      if (!traveling && running && now - lastPaint < (goal === 0 ? 60 : 32))
        return;
      lastPaint = now;
      const d = camera.distance,
        m = Math.min(w, h),
        reveal = smooth(0.04, 1.45, d),
        deep = smooth(1.42, 3.5, d);
      const fade = 1 - smooth(1.7, 2.94, d),
        orbit = 1 - 0.96 * smooth(1.52, 3.25, d);

      const cx = w * 0.5,
        cy = h * 0.5,
        ax = Math.min(w * 0.93, h * 1.45),
        ay = Math.min(h * 0.86, w * 0.63);
      const angle = -0.22 + 0.15 * deep,
        cos = Math.cos(angle),
        sin = Math.sin(angle);
      const solar = fade * (1 - smooth(1, 1.65, zoom));
      const change = paintedDistance !== d;
      if (change) {
        paintedDistance = d;
        globe.toggleAttribute("data-flying", d > 0.01);
        disc.style.width = Math.min(w * 1.1, h * 1.55) + "px";
        disc.style.opacity = String(smooth(1.76, 2.94, d));
        disc.style.transform =
          "translate(-50%,-50%) rotate(" +
          (1 - deep) * -15 +
          "deg) scale(" +
          Math.exp((1 - deep) * 0.76) +
          ")";
        stardust.style.transform =
          "rotate(" + -d * 2.1 + "deg) scale(" + (1.4 - d * 0.114) + ")";
        tracks.style.opacity = String(reveal * fade * 0.55);
        tracks.style.width = ax + "px";
        tracks.style.height = ay + "px";
        tracks.style.transform =
          "translate(-50%,-50%) rotate(" + angle + "rad) scale(" + orbit + ")";
      }
      const targets: Target[] = [];
      paths.forEach(([radius, initial, period, size], id) => {
        if (!change && d === 0 && id >= 3) return;
        const theta = initial + (camera.clock * 2 * Math.PI) / period;
        const ox = radius * ax * Math.cos(theta),
          oy = radius * ay * Math.sin(theta);
        const closeX = w * 0.495 * Math.cos(theta),
          closeY = h * 0.488 * Math.sin(theta);
        const x = orbit * mix(closeX, cos * ox - sin * oy, reveal),
          y = orbit * mix(closeY, sin * ox + cos * oy, reveal);
        if (id === 8) {
          const scale =
            (mix(0.99 * Math.exp(-d), size * 2, reveal) * orbit) / 0.99;
          globe.style.transform =
            d > 0
              ? "translate3d(" +
                x * reveal +
                "px," +
                y * reveal +
                "px,0) scale(" +
                scale +
                ")"
              : "";
          const photo = smooth(0.78, 1.27, d);
          globe.style.opacity = String(1 - photo);
          const mini = layers[id];
          mini.style.opacity = String(photo * fade);
          mini.style.transform =
            "translate3d(" +
            (cx + x * reveal) +
            "px," +
            (cy + y * reveal) +
            "px,0) translate(-50%,-50%) scale(" +
            (m * 0.495 * scale) / 64 +
            ")";
          shadows[id]!.style.transform =
            "rotate(" + Math.atan2(-y, -x) + "rad)";
          if (fade > 0.3)
            targets.push({
              id,
              x: cx + x * reveal,
              y: cy + y * reveal,
              r: Math.max(12, m * 0.495 * scale),
            });
          return;
        }
        const el = layers[id],
          sun = id === 7;
        const visible =
          solar *
          (id < 3 ? 1 : sun ? smooth(0.51, 1.08, d) : smooth(0.15, 0.75, d));
        el.style.opacity = String(visible);
        if (!visible) return;
        const r = m * size * orbit * mix(id === 3 ? 0.8 : 1.29, 1, reveal);
        const dx = sun ? 0 : x,
          dy = sun ? 0 : y;
        el.style.transform =
          "translate3d(" +
          (cx + dx) +
          "px," +
          (cy + dy) +
          "px,0) translate(-50%,-50%) scale(" +
          r / 64 +
          ")";
        if (!sun) {
          const shade = shadows[id]!;
          shade.style.transform = "rotate(" + Math.atan2(-dy, -dx) + "rad)";
          shade.style.opacity = String(0.9 + 0.09 * Math.sin(theta));
          if (visible > 0.35)
            targets.push({
              id,
              x: cx + dx,
              y: cy + dy,
              r: Math.max(12, r * (id === 1 ? 1.55 : 1)),
            });
        }
      });
      hits.current = targets;
      if (tag.current) {
        const p = targets.find((t) => t.id === selected);
        tag.current.hidden = !p;
        if (p) {
          tag.current.style.left = Math.max(40, Math.min(w - 40, p.x)) + "px";
          tag.current.style.top = Math.min(h - 24, p.y + p.r + 5) + "px";
        }
      }
    };
    const resize = new ResizeObserver(() => {
      w = scene.clientWidth;
      h = scene.clientHeight;
      paintedDistance = -1;
      lastPaint = -Infinity;
      if (!frame) frame = requestAnimationFrame(draw);
    });
    resize.observe(scene);
    draw(prev);
    return () => {
      resize.disconnect();
      cancelAnimationFrame(frame);
      globe.removeAttribute("data-flying");
      globe.style.transform = "";
      globe.style.opacity = "";
      hits.current = [];
    };
  }, [zoom, active, reduced, earth, hits, selected, tag]);
  return (
    <div className="cosmos" ref={root} aria-hidden="true">
      <img className="disc" fetchPriority="low" src={galaxy} alt="" />
      <div className="dust">
        {Array.from({ length: 115 }, (_, i) => (
          <i
            key={i}
            style={{
              left: ((i * 61.803) % 100) + "%",
              top: ((i * i * 7.13 + 23) % 100) + "%",
              opacity: 0.17 + (i % 7) * 0.09,
            }}
          />
        ))}
      </div>
      <svg
        className="tracks"
        viewBox="0 0 1000 1000"
        preserveAspectRatio="none"
      >
        {paths.map(
          ([r], i) =>
            r > 0 && (
              <circle
                key={i}
                cx="500"
                cy="500"
                r={r * 1000}
                fill="none"
                stroke="#7a9ec4"
                strokeWidth=".7"
                vectorEffect="non-scaling-stroke"
              />
            ),
        )}
      </svg>
      {bodies.map((src, id) => (
        <div key={id} data-body={id} className={"orb orb-" + id}>
          {id === 1 && <img className="rings" src={rings} alt="" />}
          <img className="surface" alt="" src={src} />
          {id !== 7 && <img className="phase" alt="" src={phase} />}
          {id === 1 && <img className="rings near" src={rings} alt="" />}
        </div>
      ))}
    </div>
  );
});
