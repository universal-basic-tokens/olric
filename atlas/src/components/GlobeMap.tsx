import { createGlobeGpu } from "../utils/globeGpu";
import { Space, PlanetView, spaceText, type Target } from "./Space";
import {
  drawNames,
  type Place,
  BoundaryTiles,
  prepareLines,
  strokeRegions,
  visibleTiles,
} from "../utils/boundaries";
import { Visits } from "./Visits";
import { LanguagePicker } from "./LanguagePicker";
import {
  alternativeColor,
  hasAlternative,
  metricValue,
  showMetric,
} from "../utils/calc";
import { grid, prepareGlobe, projectGlobe } from "../utils/sphere";
import React, { useEffect, useRef, useState, useCallback } from "react";
import {
  geoGraticule10,
  geoNaturalEarth1,
  geoOrthographic,
  geoPath,
} from "d3-geo";
import { Globe, Map as MapIcon, Plus, Minus, RotateCcw } from "lucide-react";
import type { CountryRecord, Language, MapProjectionMode } from "../types";
import { UI_TEXT } from "../i18n/translations";
import {
  HOUR_BUCKETS,
  STATUS_COLORS,
  getCountryFillColor,
} from "../utils/calc";

interface GeoFeature {
  type: "Feature";
  id?: string;
  properties: {
    iso3: string;
    name_tr: string;
    name_en: string;
    continent: string;
  };
  geometry: GeoJSON.Geometry;
}

interface GeoCollection {
  type: "FeatureCollection";
  features: GeoFeature[];
}

interface GlobeMapProps {
  planet: Target | null;
  labelPlanet: (target: Target | null) => void;
  focusId: number;
  busy: boolean;
  changeLanguage: (lang: Language) => void;
  geoData: GeoCollection | null;
  countriesByIso: Map<string, CountryRecord>;
  selectedIso3: string | null;
  compareIso3s: string[];
  budgetUsd: number;
  lang: Language;
  onSelectCountry: (iso3: string) => void;
}

const Sky = React.memo(function Sky() {
  let seed = 327;
  const rand = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296;
  return (
    <svg aria-hidden="true" className="sky" width="100%" height="100%">
      {Array.from({ length: 210 }, (_, i) => (
        <circle
          key={i}
          cx={rand() * 100 + "%"}
          cy={rand() * 100 + "%"}
          r={0.35 + rand() * 0.85}
          fill="#cce8ff"
          opacity={0.16 + rand() * 0.58}
        />
      ))}
    </svg>
  );
});
const DEFAULT_ROTATION: [number, number, number] = [-34.51, -39.35, 0];

export const GlobeMap: React.FC<GlobeMapProps> = ({
  planet,
  labelPlanet,
  focusId,
  busy,
  changeLanguage,
  geoData,
  countriesByIso,
  selectedIso3,
  compareIso3s,
  budgetUsd,
  lang,
  onSelectCountry,
}) => {
  const t = UI_TEXT[lang];
  const containerRef = useRef<HTMLDivElement>(null);
  const gpuRef = useRef<HTMLCanvasElement>(null);
  const gpu = useRef<ReturnType<typeof createGlobeGpu>>(null);
  const gpuFailed = useRef(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [mode, setMode] = useState<MapProjectionMode>("globe");
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [inView, setInView] = useState(true);
  const [resting, setResting] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const rest = useCallback(() => {
    setResting(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      setResting(false);
      setHovered(null);
    }, 8500);
  }, []);
  const [zoom, setZoom] = useState(1);
  const bodies = useRef<Target[]>([]);

  const cosmic = mode === "globe" && zoom < 1;
  useEffect(() => {
    labelPlanet(null);
    setHovered(null);
  }, [zoom, mode]);
  const autoRotate =
    zoom >= 1 &&
    zoom < 2 &&
    inView &&
    !busy &&
    !resting &&
    !planet &&
    !prefersReducedMotion &&
    mode === "globe";
  useEffect(() => {
    const el = containerRef.current!;
    let visible = true;
    const sync = () => setInView(visible && !document.hidden);
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    observer.observe(el);
    document.addEventListener("visibilitychange", sync);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", sync);
      window.clearTimeout(timer.current);
    };
  }, []);
  const wasBusy = useRef(busy);
  useEffect(() => {
    if (wasBusy.current && !busy) rest();
    wasBusy.current = busy;
    if (busy) {
      targetRotationRef.current = null;
      speed.current = { x: 0, y: 0, time: 0 };
      setHovered(null);
    }
  }, [busy, rest]);

  const [hovered, setHovered] = useState<{
    iso3: string;
    x: number;
    y: number;
  } | null>(null);

  const rotationRef = useRef<[number, number, number]>([...DEFAULT_ROTATION]);
  const targetRotationRef = useRef<[number, number, number] | null>(null);
  const isDraggingRef = useRef(false);
  const dragStartRef = useRef<{
    x: number;
    y: number;
    rot: [number, number, number];
  } | null>(null);
  const movedDuringDragRef = useRef(false);
  const sizeRef = useRef<{ width: number; height: number }>({
    width: 800,
    height: 560,
  });

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setPrefersReducedMotion(mq.matches);
    const handler = (e: MediaQueryListEvent) =>
      setPrefersReducedMotion(e.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  const fromMap = useRef(false);
  const focusKey = useRef("");
  // Focus selected country smoothly on the 3D globe
  useEffect(() => {
    if (!selectedIso3 || mode !== "globe") return;
    const country = countriesByIso.get(selectedIso3);
    if (!country) return;
    const key = selectedIso3 + ":" + mode + ":" + focusId;
    if (focusKey.current === key) return;
    focusKey.current = key;
    if (fromMap.current) {
      fromMap.current = false;
      if (zoom > 2) return;
    }
    labelPlanet(null);
    if (zoom < 1) setZoom(1);
    if (zoom > 6) setZoom(4);
    const [lon, lat] = country.center;
    speed.current = { time: 0, x: 0, y: 0 };
    const nextRot: [number, number, number] = [
      -lon,
      -Math.max(-85, Math.min(85, lat)),
      0,
    ];
    if (prefersReducedMotion) {
      rotationRef.current = nextRot;
      targetRotationRef.current = null;
    } else {
      targetRotationRef.current = nextRot;
    }
  }, [focusId, selectedIso3, countriesByIso, mode, prefersReducedMotion]);

  const flatPan = useRef<[number, number]>([0, 0]);
  const flatOrigin = useRef<[number, number]>([0, 0]);
  // Keep the Earth bitmap stable while the space camera is moving.
  const mapZoom = cosmic ? 0 : zoom;
  // Animate the optical scale without re-rendering the React tree per frame.
  const optical = useRef(1);
  const lastTick = useRef(0);
  const getProjection = useCallback(
    (width: number, height: number) => {
      const zoom = mode === "globe" && mapZoom ? optical.current : mapZoom;
      if (mode === "globe") {
        const baseScale = Math.min(width, height) * 0.495;
        return geoOrthographic()
          .scale(baseScale * Math.max(1, zoom))
          .translate([width / 2, height / 2])
          .clipAngle(90)
          .rotate(rotationRef.current);
      }
      const baseScale = Math.min(width / 5.65, height / 3.1);
      return geoNaturalEarth1()
        .scale(baseScale * zoom)
        .translate([
          width / 2 + flatPan.current[0] * zoom,
          height / 2 + flatPan.current[1] * zoom,
        ]);
    },
    [mode, mapZoom],
  );

  const land = React.useMemo(
    () => prepareGlobe(geoData?.features ?? []),
    [geoData],
  );
  const hitPaths = useRef(new Map<string, Path2D>());
  const position =
    useRef<React.ComponentProps<typeof Visits>["position"]["current"]>(null);
  const dirty = useRef(true);
  const names = useRef<Place[]>([]);
  const regions = useRef<Float32Array | null>(null),
    fine = useRef<Float32Array | null>(null);
  const boundaries = React.useMemo(() => new BoundaryTiles(), []);
  const touch = useRef(new Map<number, [number, number]>());
  const pinch = useRef({ width: 0, scale: 1 });
  const detailed = zoom >= 2;
  useEffect(() => {
    let ignore = false;
    const data = (window as any).atlasFiles;
    const load = async (
      key: string,
      dest: React.MutableRefObject<Float32Array | null>,
    ) => {
      if (dest.current) return;
      try {
        const lines = data
          ? data["/data/" + key + ".json"]
          : await fetch(
              import.meta.env.BASE_URL + "data/" + key + ".json",
            ).then((r) => r.json());
        if (!ignore && lines) {
          dest.current = prepareLines(lines);
          dirty.current = true;
          wake.current();
        }
      } catch {
        /* Country data remains usable during a boundary outage. */
      }
    };
    load("regions", regions);
    if (detailed) {
      load("regions-fine", fine);
      if (!names.current.length)
        Promise.resolve(
          data
            ? data["/data/places.json"]
            : fetch(import.meta.env.BASE_URL + "data/places.json").then((r) =>
                r.json(),
              ),
        )
          .then((items) => {
            if (!ignore && Array.isArray(items)) {
              names.current = items;
              dirty.current = true;
              wake.current();
            }
          })
          .catch(() => {});
    }
    return () => {
      ignore = true;
    };
  }, [detailed]);
  useEffect(() => () => boundaries.stop(), [boundaries]);

  const wake = useRef<() => void>(() => {});

  useEffect(() => {
    const layer = gpuRef.current!;
    function release() {
      gpu.current?.dispose();
      gpu.current = null;
      layer.style.visibility = "hidden";
    }
    const redraw = () => {
      dirty.current = true;
      wake.current();
    };
    function lost(e: Event) {
      e.preventDefault();
      gpuFailed.current = true;
      release();
      redraw();
    }
    function restored() {
      gpuFailed.current = false;
      redraw();
    }
    layer.addEventListener("webglcontextlost", lost);
    layer.addEventListener("webglcontextrestored", restored);
    return () => {
      layer.removeEventListener("webglcontextlost", lost);
      layer.removeEventListener("webglcontextrestored", restored);
      release();
      gpuFailed.current = false;
    };
  }, [land]);

  const speed = useRef({ time: 0, x: 0, y: 0 });
  const hoverId = hovered?.iso3;
  const colors = React.useMemo(
    () =>
      new Map(
        Array.from(countriesByIso, ([id, c]) => [
          id,
          getCountryFillColor(c, budgetUsd),
        ]),
      ),
    [countriesByIso, budgetUsd],
  );
  const draw = useCallback(() => {
    const zoom = mode === "globe" && mapZoom ? optical.current : mapZoom;
    const canvas = canvasRef.current;
    if (!canvas || !geoData) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const { width, height } = sizeRef.current;
    const dpr = Math.min(autoRotate ? 1.4 : 2, window.devicePixelRatio || 1);
    if (
      canvas.width !== Math.round(width * dpr) ||
      canvas.height !== Math.round(height * dpr)
    ) {
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    }

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, width, height);

    const projection = getProjection(width, height);
    const path = geoPath(projection, ctx);

    const r = projection.scale(),
      cx = width / 2,
      cy = height / 2;
    const moving =
      zoom !== mapZoom ||
      zoom === 0 ||
      isDraggingRef.current ||
      !!targetRotationRef.current ||
      autoRotate ||
      Math.abs(speed.current.x) + Math.abs(speed.current.y) > 0.002;
    const [lon, lat] = rotationRef.current;
    const layer = gpuRef.current!;
    let accelerated = false;
    if (moving && mode === "globe" && zoom <= 16 && !gpuFailed.current) {
      try {
        gpu.current ??= createGlobeGpu(layer, land, geoData.features);
        if (!gpu.current) gpuFailed.current = true;
        else
          accelerated = gpu.current.render(
            width,
            height,
            r,
            dpr,
            lon,
            lat,
            colors,
            regions.current,
            selectedIso3,
            compareIso3s,
            hoverId,
          );
      } catch (err) {
        gpu.current?.dispose();
        gpu.current = null;
        gpuFailed.current = true;
        console.warn("Using the Canvas globe", err);
      }
    }
    layer.style.visibility = accelerated ? "visible" : "hidden";
    if (accelerated) {
      hitPaths.current.clear();
    } else {
      ctx.beginPath();
      if (mode === "globe") ctx.arc(cx, cy, r, 0, 2 * Math.PI);
      else path({ type: "Sphere" });
      ctx.fillStyle = "#162f47";
      ctx.fill();
      ctx.strokeStyle = "#6295ae";
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.beginPath();
      if (mode === "globe")
        grid(ctx, rotationRef.current[0], rotationRef.current[1], r, cx, cy);
      else path(geoGraticule10());
      ctx.strokeStyle = "#294761";
      ctx.lineWidth = 0.55;
      ctx.stroke();
      const shapes =
        mode === "globe"
          ? projectGlobe(land, lon, lat, r, cx, cy, moving)
          : new Map(
              geoData.features.map((f) => [
                f.properties.iso3,
                new Path2D(geoPath(projection)(f as GeoJSON.Feature) || ""),
              ]),
            );
      hitPaths.current = shapes;
      ctx.lineJoin = "round";
      ctx.lineWidth = moving ? 0.68 : 0.95;
      ctx.strokeStyle = "#e8f2f4bd";
      for (const [id, shape] of shapes) {
        ctx.fillStyle = colors.get(id) || STATUS_COLORS.no_data;
        ctx.fill(shape, "evenodd");
        ctx.stroke(shape);
      }
      const tiles =
        zoom >= 7 && !moving && !(window as any).atlasFiles
          ? visibleTiles(projection, width, height)
          : [];
      boundaries.request(tiles, () => {
        dirty.current = true;
        wake.current();
      });
      const mesh =
        zoom >= 2 && !moving && fine.current ? fine.current : regions.current;
      if (
        mesh &&
        !(tiles.length && tiles.every((t) => boundaries.cache.has(t.key)))
      ) {
        strokeRegions(ctx, mesh, projection, mode === "globe", zoom, moving);
      }
      if (tiles.length) boundaries.draw(ctx, projection, tiles);
      for (const id of [...compareIso3s, hoverId, selectedIso3]) {
        const shape = id && shapes.get(id);
        if (!shape) continue;
        ctx.lineWidth = id === selectedIso3 ? 2.2 : 1.6;
        ctx.strokeStyle = id === hoverId ? "#ffffff" : "#172840";
        ctx.stroke(shape);
      }
      if (zoom >= 3 && !moving)
        drawNames(
          ctx,
          projection,
          mode === "globe",
          names.current,
          width,
          height,
          tiles.flatMap((t) => boundaries.cache.get(t.key)?.towns || []),
        );
    }
    position.current?.({ projection, globe: mode === "globe", lon, lat });
    // Pin marker for selected country (helps locate small islands)
    if (selectedIso3 && zoom >= 1 && zoom < 5) {
      const sel = countriesByIso.get(selectedIso3);
      if (sel) {
        const projected = projection(sel.center);
        if (projected) {
          const [px, py] = projected;
          // Check if on visible hemisphere in globe mode
          let visible = true;
          if (mode === "globe") {
            const [rLon, rLat] = rotationRef.current;
            const dLon = ((sel.center[0] + rLon) * Math.PI) / 180;
            const lat1 = (sel.center[1] * Math.PI) / 180;
            const lat2 = (-rLat * Math.PI) / 180;
            const cosDist =
              Math.sin(lat1) * Math.sin(lat2) +
              Math.cos(lat1) * Math.cos(lat2) * Math.cos(dLon);
            visible = cosDist > 0.05;
          }
          if (visible && px >= 0 && px <= width && py >= 0 && py <= height) {
            const label =
              sel[
                ("name_" + lang) as
                  "name_tr" | "name_en" | "name_de" | "name_es"
              ] || sel.name_en;
            ctx.font = '600 13px "Inter Variable",sans-serif';
            const w = Math.min(width - 12, ctx.measureText(label).width + 24);
            const x = Math.max(w / 2 + 5, Math.min(width - w / 2 - 5, px)),
              y = py < 52 ? py + 17 : py - 48;
            ctx.fillStyle = "#15203a";
            ctx.beginPath();
            ctx.roundRect(x - w / 2, y, w, 31, 10);
            ctx.fill();
            ctx.beginPath();
            ctx.arc(px, py, 6, 0, 2 * Math.PI);
            ctx.fill();
            ctx.strokeStyle = "white";
            ctx.lineWidth = 3;
            ctx.stroke();
            ctx.textAlign = "center";
            ctx.fillStyle = "white";
            ctx.fillText(label, x, y + 20, w - 14);
          }
        }
      }
    }

    ctx.restore();
  }, [
    lang,
    geoData,
    countriesByIso,
    selectedIso3,
    compareIso3s,
    land,
    colors,
    autoRotate,
    hoverId,
    budgetUsd,
    mode,
    getProjection,
    mapZoom,
    boundaries,
  ]);

  // Keep one frame scheduled even when pinch updates arrive before every paint.
  const latest = useRef({ draw, mapZoom });
  React.useLayoutEffect(() => {
    latest.current = { draw, mapZoom };
    dirty.current = true;
    wake.current();
  }, [draw, mapZoom]);

  // Animation & Resize loop
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        if (width > 0 && height > 0) {
          if (
            width !== sizeRef.current.width ||
            height !== sizeRef.current.height
          ) {
            sizeRef.current = { width, height };
            dirty.current = true;
            wake.current();
          }
        }
      }
    });
    ro.observe(container);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!inView) return;
    let rafId = 0;
    const tick = () => {
      rafId = 0;
      const { draw, mapZoom } = latest.current;
      let needsRedraw = dirty.current;
      dirty.current = false;
      const now = performance.now(),
        dt = Math.min(50, now - lastTick.current);
      lastTick.current = now;
      const goal = mode === "globe" ? Math.max(1, mapZoom) : 1;
      const diff = Math.log(goal / optical.current);
      if (diff) {
        optical.current =
          prefersReducedMotion ||
          !mapZoom ||
          Math.abs(diff) < 0.001 ||
          goal > 16 ||
          optical.current > 16
            ? goal
            : optical.current * Math.exp(diff * (1 - Math.exp(-dt / 78)));
        needsRedraw = true;
        if (optical.current !== goal) wake.current();
      }
      const ease = 1 - Math.exp(-dt / 95);

      if (
        targetRotationRef.current &&
        mode === "globe" &&
        !isDraggingRef.current
      ) {
        const [tLon, tLat, tRoll] = targetRotationRef.current;
        const [cLon, cLat, cRoll] = rotationRef.current;
        // Shortest angular path for longitude
        let dLon = ((tLon - cLon + 540) % 360) - 180;
        const dLat = tLat - cLat;
        if (
          Math.abs(dLon) < 0.08 / Math.max(mapZoom, 1) &&
          Math.abs(dLat) < 0.08 / Math.max(mapZoom, 1)
        ) {
          rotationRef.current = [tLon, tLat, tRoll];
          targetRotationRef.current = null;
        } else {
          rotationRef.current = [cLon + dLon * ease, cLat + dLat * ease, cRoll];
        }
        needsRedraw = true;
      } else if (
        mode === "globe" &&
        !isDraggingRef.current &&
        !prefersReducedMotion &&
        Math.abs(speed.current.x) + Math.abs(speed.current.y) > 0.002
      ) {
        const v = speed.current;
        rotationRef.current = [
          (rotationRef.current[0] + v.x * dt) % 360,
          Math.max(-86, Math.min(86, rotationRef.current[1] + v.y * dt)),
          0,
        ];
        const decay = Math.exp(-dt / 125);
        v.x *= decay;
        v.y *= decay;
        needsRedraw = true;
      } else if (
        autoRotate &&
        mode === "globe" &&
        !isDraggingRef.current &&
        !prefersReducedMotion &&
        !busy
      ) {
        const [lon, lat, roll] = rotationRef.current;
        rotationRef.current = [(lon + dt * 0.0035) % 360, lat, roll];
        needsRedraw = true;
      }

      if (needsRedraw) {
        draw();
      }
      if (
        autoRotate ||
        (targetRotationRef.current && mode === "globe") ||
        (!isDraggingRef.current &&
          !prefersReducedMotion &&
          mode === "globe" &&
          Math.abs(speed.current.x) + Math.abs(speed.current.y) > 0.002)
      )
        wake.current();
    };
    wake.current = () => {
      if (!rafId) rafId = requestAnimationFrame(tick);
    };
    dirty.current = true;
    wake.current();
    return () => {
      cancelAnimationFrame(rafId);
      wake.current = () => {};
    };
  }, [autoRotate, mode, prefersReducedMotion, busy, inView]);

  const findCountryAtPoint = useCallback(
    (clientX: number, clientY: number): string | null => {
      const canvas = canvasRef.current;
      if (!canvas || !geoData) return null;
      const rect = canvas.getBoundingClientRect();
      const x = clientX - rect.left;
      const y = clientY - rect.top;
      const ctx = canvas.getContext("2d");
      if (!ctx) return null;
      if (
        gpuRef.current?.style.visibility === "visible" ||
        !hitPaths.current.size
      ) {
        const [lon, lat] = rotationRef.current;
        hitPaths.current = projectGlobe(
          land,
          lon,
          lat,
          getProjection(rect.width, rect.height).scale(),
          rect.width / 2,
          rect.height / 2,
          false,
        );
      }
      for (const [id, path] of hitPaths.current)
        if (ctx.isPointInPath(path, x, y, "evenodd")) return id;
      return null;
    },
    [geoData, land, getProjection],
  );

  const limitZoom = (n: number) =>
    Math.max(
      mode === "globe" ? 0.03 : 0.85,
      Math.min(mode === "globe" ? 1600 : 6, n),
    );
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as Element).closest(".city-panel")) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    touch.current.set(e.pointerId, [e.clientX, e.clientY]);
    if (touch.current.size > 1) {
      const [a, b] = [...touch.current.values()];
      pinch.current = {
        width: Math.max(1, Math.hypot(a[0] - b[0], a[1] - b[1])),
        scale: zoom,
      };
      movedDuringDragRef.current = true;
      speed.current = { time: 0, x: 0, y: 0 };
      return;
    }
    flatOrigin.current = [...flatPan.current];
    speed.current = { x: 0, y: 0, time: performance.now() };
    setHovered(null);
    rest();
    isDraggingRef.current = true;
    movedDuringDragRef.current = false;
    targetRotationRef.current = null;
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      rot: [...rotationRef.current],
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (touch.current.has(e.pointerId))
      touch.current.set(e.pointerId, [e.clientX, e.clientY]);
    if (touch.current.size > 1) {
      const [a, b] = [...touch.current.values()];
      setZoom(
        limitZoom(
          (pinch.current.scale * Math.hypot(a[0] - b[0], a[1] - b[1])) /
            pinch.current.width,
        ),
      );
      return;
    }
    if (isDraggingRef.current && mode === "flat" && dragStartRef.current) {
      const dx = e.clientX - dragStartRef.current.x,
        dy = e.clientY - dragStartRef.current.y;
      if (Math.hypot(dx, dy) > 4 && zoom > 1) {
        movedDuringDragRef.current = true;
        flatPan.current = [
          flatOrigin.current[0] + dx / zoom,
          flatOrigin.current[1] + dy / zoom,
        ];
        dirty.current = true;
        wake.current();
      }
      return;
    }
    if (autoRotate && !isDraggingRef.current) return;
    if (cosmic) {
      if (
        dragStartRef.current &&
        Math.hypot(
          e.clientX - dragStartRef.current.x,
          e.clientY - dragStartRef.current.y,
        ) > 4
      )
        movedDuringDragRef.current = true;
      return;
    }
    const rect = canvas.getBoundingClientRect();

    if (isDraggingRef.current && dragStartRef.current && mode === "globe") {
      const dx = e.clientX - dragStartRef.current.x;
      const dy = e.clientY - dragStartRef.current.y;
      if (Math.hypot(dx, dy) > 4) {
        movedDuringDragRef.current = true;
      }
      const sensitivity =
        57.29578 /
        (Math.min(rect.width, rect.height) * 0.495 * optical.current);
      const horizontal =
        sensitivity /
        Math.max(0.18, Math.cos((dragStartRef.current.rot[1] * Math.PI) / 180));
      const now = performance.now(),
        dt = Math.max(6, now - speed.current.time);
      const clamp = (v: number) => Math.min(0.22, Math.max(-0.22, v));
      speed.current = {
        time: now,
        x: clamp(
          (dragStartRef.current.rot[0] +
            dx * horizontal -
            rotationRef.current[0]) /
            dt,
        ),
        y: clamp(
          (dragStartRef.current.rot[1] -
            dy * sensitivity -
            rotationRef.current[1]) /
            dt,
        ),
      };
      rotationRef.current = [
        dragStartRef.current.rot[0] + dx * horizontal,
        Math.max(
          -86,
          Math.min(86, dragStartRef.current.rot[1] - dy * sensitivity),
        ),
        0,
      ];
      dirty.current = true;
      wake.current();
      return;
    }

    if (
      optical.current !== zoom ||
      autoRotate ||
      cosmic ||
      canvas.hasAttribute("data-flying")
    )
      return;
    const iso3 = findCountryAtPoint(e.clientX, e.clientY);
    if (iso3 && iso3 !== selectedIso3) {
      if (hovered?.iso3 === iso3) return;
      setHovered({ iso3, x: e.clientX - rect.left, y: e.clientY - rect.top });
    } else if (hovered) {
      setHovered(null);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    touch.current.delete(e.pointerId);
    if (touch.current.size) {
      dragStartRef.current = null;
      movedDuringDragRef.current = true;
      return;
    }
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;
    rest();
    dirty.current = true;
    wake.current();
    if (
      !movedDuringDragRef.current ||
      performance.now() - speed.current.time > 70
    )
      speed.current = { time: 0, x: 0, y: 0 };
    if (!cosmic && canvasRef.current?.hasAttribute("data-flying")) return;
    if (!movedDuringDragRef.current) {
      const rect = e.currentTarget.getBoundingClientRect(),
        x = e.clientX - rect.left,
        y = e.clientY - rect.top;
      const hit = bodies.current.find((p) => p.id === 8);
      const inEarth =
        zoom >= 1
          ? Math.hypot(x - rect.width / 2, y - rect.height / 2) <=
            Math.min(rect.width, rect.height) * zoom * 0.495
          : hit && Math.hypot(hit.x - x, hit.y - y) <= hit.r;
      if (mode === "globe" && !inEarth) {
        labelPlanet(
          bodies.current
            .filter((p) => p.id !== 8 && Math.hypot(p.x - x, p.y - y) < p.r)
            .sort(
              (a, b) =>
                Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y),
            )[0] ?? null,
        );
        return;
      }
      labelPlanet(null);
      if (cosmic) {
        setZoom(1);
        return;
      }
      const iso3 = findCountryAtPoint(e.clientX, e.clientY);
      if (iso3) {
        setHovered(null);
        rest();
        fromMap.current = mode === "globe";
        onSelectCountry(iso3);
      }
    }
    dragStartRef.current = null;
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    rest();
    if ((e.target as Element).closest(".city-panel")) return;
    const factor =
      zoom <= 1 && mode === "globe"
        ? Math.exp(
            -Math.sign(e.deltaY) *
              Math.min(
                0.32,
                Math.abs(e.deltaY) * (e.deltaMode === 0 ? 0.003 : 0.09),
              ),
          )
        : Math.pow(
            1.32,
            -Math.sign(e.deltaY) *
              Math.min(1, Math.abs(e.deltaY) / (e.deltaMode === 0 ? 100 : 3)),
          );
    if (mode === "globe") {
      const rect = e.currentTarget.getBoundingClientRect();
      const pt = getProjection(rect.width, rect.height).invert?.([
        e.clientX - rect.left,
        e.clientY - rect.top,
      ]);
      if (pt && zoom >= 1 && factor > 1 && zoom < 1600) {
        if (prefersReducedMotion || zoom > 16) targetRotationRef.current = null;
        const rot = targetRotationRef.current ?? rotationRef.current;
        const dx = ((((pt[0] + rot[0]) % 360) + 540) % 360) - 180;
        const aim =
          prefersReducedMotion || zoom > 16 ? rotationRef : targetRotationRef;
        aim.current = [
          rot[0] - dx * (1 - 1 / factor),
          Math.max(
            -85,
            Math.min(85, rot[1] - (pt[1] + rot[1]) * (1 - 1 / factor)),
          ),
          0,
        ];
      }
    }
    setZoom((z) => (z < 1 && z * factor >= 1 ? 1 : limitZoom(z * factor)));
  };

  const hoveredCountry = hovered ? countriesByIso.get(hovered.iso3) : undefined;
  const gdp = countriesByIso.values().next().value?.mode === "gdp";
  const monthly = countriesByIso.values().next().value?.mode === "monthly";
  const hoveredHours = hoveredCountry
    ? metricValue(hoveredCountry, budgetUsd)
    : null;

  return (
    <section
      className={
        "globe-stage" + (cosmic ? " cosmic" : "") + (zoom < 0.1 ? " deep" : "")
      }
      aria-label={mode === "globe" ? t.globeMode : t.flatMode}
    >
      <Sky />
      <h1>
        <Globe size={23} strokeWidth={1.65} />
        olric.app <span className="atlas-name">{t.appTitle}</span>
      </h1>
      <div
        className="map-toolbar"
        onClick={() => {
          rest();
          labelPlanet(null);
        }}
      >
        <LanguagePicker lang={lang} change={changeLanguage} />
        <div className="map-zoom-controls">
          <button
            className="icon-btn"
            title={mode === "globe" ? t.flatMode : t.globeMode}
            aria-label={mode === "globe" ? t.flatMode : t.globeMode}
            onClick={() => {
              focusKey.current = "";
              setMode(mode === "globe" ? "flat" : "globe");
              speed.current = { time: 0, x: 0, y: 0 };
              flatPan.current = [0, 0];
              setZoom(1);
            }}
          >
            {mode === "globe" ? <MapIcon size={18} /> : <Globe size={18} />}
          </button>

          <button
            type="button"
            className="icon-btn"
            onClick={() =>
              setZoom((z) =>
                z < 1 ? Math.min(1, z * 1.8) : limitZoom(z * 1.8),
              )
            }
            aria-label={t.zoomIn}
            title={t.zoomIn}
          >
            <Plus size={15} />
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={() => setZoom((z) => limitZoom(z / 1.8))}
            aria-label={t.zoomOut}
            title={t.zoomOut}
          >
            <Minus size={15} />
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={() => {
              flatPan.current = [0, 0];
              setZoom(1);
              rotationRef.current = [...DEFAULT_ROTATION];
              targetRotationRef.current = null;
              speed.current = { time: 0, x: 0, y: 0 };
              dirty.current = true;
              wake.current();
            }}
            aria-label={t.resetView}
            title={t.resetView}
          >
            <RotateCcw size={15} />
          </button>
        </div>
      </div>

      {/* Canvas Container */}
      <div
        className="canvas-wrap"
        style={
          planet
            ? { visibility: "hidden", opacity: 0, pointerEvents: "none" }
            : undefined
        }
        ref={containerRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={() => {
          touch.current.clear();
          dragStartRef.current = null;
          rest();
          isDraggingRef.current = false;
          setHovered(null);
        }}
        onPointerLeave={() => {
          setHovered(null);
        }}
        onWheel={handleWheel}
      >
        <canvas
          ref={canvasRef}
          className={`globe-canvas ${hovered ? "pointer" : ""}`}
          role="img"
          aria-label={t.appTitle + " · " + t.search}
        />

        <canvas className="earth-gpu" aria-hidden="true" ref={gpuRef} />
        {mode === "globe" && (
          <Space
            zoom={zoom}
            hits={bodies}
            earth={canvasRef}
            surface={gpuRef}
            active={inView && !busy && !planet}
            reduced={prefersReducedMotion}
          />
        )}

        <Visits lang={lang} rows={countriesByIso} position={position} />
        {/* Hover Tooltip */}
        {hovered && hoveredCountry && (
          <div
            className="map-tooltip"
            style={{
              left: Math.min(hovered.x + 14, sizeRef.current.width - 210),
              top: Math.max(12, hovered.y - 12),
            }}
            role="status"
            aria-live="polite"
          >
            <div className="tooltip-head">
              <strong>
                {lang === "tr"
                  ? hoveredCountry.name_tr
                  : hoveredCountry.name_en}
              </strong>
              <span className="iso-tag">{hoveredCountry.iso3}</span>
            </div>
            {hoveredCountry.status === "computable" ? (
              <div className="tooltip-metric">
                <span className="mono-num">
                  {showMetric(hoveredCountry, hoveredHours, lang)}
                </span>
                <span className="muted-small">
                  ({budgetUsd} USD · {hoveredCountry.wage_year})
                </span>
              </div>
            ) : (
              <div className="tooltip-status">
                {hasAlternative(hoveredCountry)
                  ? t.alternative
                  : gdp
                    ? t.none + " · " + t.bench
                    : t.statusLabels[hoveredCountry.status]}
              </div>
            )}
          </div>
        )}
      </div>

      {planet && (
        <PlanetView
          id={planet.id}
          lang={lang}
          change={(id) => labelPlanet(id === null ? null : { ...planet, id })}
        />
      )}
      {zoom >= 7 && !(window as any).atlasFiles && (
        <div className="tile-credit">
          <a href="https://openfreemap.org/" target="_blank" rel="noreferrer">
            OpenFreeMap
          </a>{" "}
          ·{" "}
          <a href="https://openmaptiles.org/" target="_blank" rel="noreferrer">
            © OpenMapTiles
          </a>{" "}
          ·{" "}
          <a
            href="https://www.openstreetmap.org/copyright"
            target="_blank"
            rel="noreferrer"
          >
            © OpenStreetMap
          </a>
        </div>
      )}
      {cosmic && (
        <div className="space-nav">
          <span>{spaceText(lang)[zoom < 0.14 ? 8 : 9]}</span>
          <button onClick={() => setZoom(1)}>
            <Globe size={15} />
            {spaceText(lang)[7]}
          </button>
        </div>
      )}
      <div
        className="legend"
        style={planet ? { visibility: "hidden" } : undefined}
      >
        <span>
          {gdp ? t.gdp : monthly ? t.monthly : t.work + " (" + t.hour + ")"}
        </span>
        <div className="bins">
          {HOUR_BUCKETS.map((b, i) => (
            <div key={b.id}>
              <i style={{ background: b.color }} />
              {["<1", "1–3", "3–6", "6–12", "12–24", "24+"][i] +
                (monthly || gdp ? "%" : "")}
            </div>
          ))}
        </div>
        {countriesByIso.values().next().value?.mode === "annual" && (
          <span className="unknown">
            <i style={{ background: alternativeColor }} />
            {t.alternative}
          </span>
        )}
        <span className="unknown">
          <i style={{ background: STATUS_COLORS.no_data }} />
          {gdp ? t.bench : t.none}
        </span>
      </div>
    </section>
  );
};
