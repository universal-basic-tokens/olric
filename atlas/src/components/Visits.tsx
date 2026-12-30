import { useEffect, useRef, useState } from "react";
import codes from "../countryCodes.json";
import type { Language, CountryRecord } from "../types";
import type { GeoProjection } from "d3-geo";
type View = {
  projection: GeoProjection;
  globe: boolean;
  lon: number;
  lat: number;
};
type Place = {
  key: string;
  country: string;
  city: string;
  region: string;
  center: [number, number];
  count: number;
  slot?: number;
  minute?: number;
};
const labels = {
  tr: ["Canlı", "Bağlanıyor", "Yaklaşık şehirler"],
  en: ["Live", "Connecting", "Approximate cities"],
  de: ["Live", "Verbinde", "Ungefähre Städte"],
  es: ["En vivo", "Conectando", "Ciudades aproximadas"],
};
let joined = false;
export function Visits({
  lang,
  rows,
  position,
}: {
  lang: Language;
  rows: Map<string, CountryRecord>;
  position: React.MutableRefObject<((view: View) => void) | null>;
}) {
  const trail = useRef<HTMLCanvasElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const [connected, connect] = useState(false);
  const [last, update] = useState("");
  const [total, setTotal] = useState(0);
  const [flash, bump] = useState(0);
  const countLabel = {
    tr: "bağlantı",
    en: "connected",
    de: "verbunden",
    es: "en línea",
  }[lang];
  const [places, setPlaces] = useState<Place[]>([]);
  const [expanded, toggle] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!expanded) return;
    const close = (e: PointerEvent) => {
      if (!panel.current?.contains(e.target as Node)) toggle(false);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") toggle(false);
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [expanded]);
  const enabled =
    location.protocol === "https:" &&
    location.hostname === "olric.app" &&
    location.pathname === "/";
  useEffect(() => {
    if (!enabled) return;
    let stopped = false,
      ws: WebSocket | undefined,
      retry = 0,
      timer = 0,
      deadline = 0,
      heartbeat = 0,
      timeout = 0;
    const check = () => {
      if (document.hidden) return;
      if (!ws || ws.readyState === 3) {
        open();
        return;
      }
      if (ws.readyState !== 1) return;
      clearTimeout(timeout);
      const socket = ws;
      socket.send("ping");
      timeout = window.setTimeout(() => {
        if (ws === socket) socket.close();
      }, 8000);
    };
    const stopCheck = () => {
      clearInterval(heartbeat);
      clearTimeout(timeout);
    };
    type Point = [number, number, number];
    const cache = "olric.help.cities.v1";
    const points: Point[] = [];
    const active = new Set<number>();
    let dirty = false;
    try {
      const saved = JSON.parse(localStorage.getItem(cache) || "[]");
      if (
        Array.isArray(saved) &&
        saved.every(
          (p) => Array.isArray(p) && p.length === 3 && p.every(Number.isFinite),
        )
      )
        for (const p of saved) points.push(p as Point);
    } catch {
      /* local storage unavailable */
    }
    function save() {
      if (!dirty) return;
      try {
        localStorage.setItem(cache, JSON.stringify(points));
      } catch {
        /* server copy remains authoritative */
      }
      dirty = false;
    }
    const reset = () => {
      active.clear();
      save();
      if (view) paint(view);
      stopCheck();
      connect(false);
      setTotal(0);
      setPlaces([]);
      toggle(false);
      update("");
      for (const mark of marks.values()) {
        clearTimeout(mark.timer);
        mark.el.remove();
      }
      marks.clear();
    };
    const marks = new Map<
      string,
      { el: HTMLSpanElement; timer: number; center: [number, number] }
    >();
    let view: View | undefined;
    function paint(v: View) {
      view = v;
      const canvas = trail.current;
      const ctx = canvas?.getContext("2d");
      if (canvas && ctx) {
        const w = canvas.clientWidth,
          h = canvas.clientHeight;
        if (canvas.width !== w) canvas.width = w;
        if (canvas.height !== h) canvas.height = h;
        ctx.clearRect(0, 0, w, h);
        const rad = Math.PI / 180,
          b = -v.lat * rad,
          sin = Math.sin(b),
          cos = Math.cos(b);
        const cutoff = Math.floor(Date.now() / 60000) - 1440;
        for (let i = 0; i < points.length; i++) {
          if (active.has(i) || !points[i]) continue;
          const [lon, lat, minute] = points[i];
          if (
            v.globe &&
            Math.sin(lat * rad) * sin +
              Math.cos(lat * rad) * cos * Math.cos((lon + v.lon) * rad) <
              0.01
          )
            continue;
          const xy = v.projection([lon, lat]);
          if (!xy) continue;
          const [x, y] = xy;
          if (x < 0 || y < 0 || x > w || y > h) continue;
          const old = minute <= cutoff;
          ctx.fillStyle = old ? "#7acbff55" : "#55ffdf66";
          ctx.beginPath();
          ctx.arc(x, y, old ? 5 : 7, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = old ? "#c2e3ff" : "#acffec";
          ctx.beginPath();
          ctx.arc(x, y, old ? 2 : 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      const occupied = new Set<string>();
      for (const { el, center } of marks.values()) {
        const a = (center[1] * Math.PI) / 180,
          b = (-v.lat * Math.PI) / 180;
        const hidden =
          v.globe &&
          Math.sin(a) * Math.sin(b) +
            Math.cos(a) *
              Math.cos(b) *
              Math.cos(((center[0] + v.lon) * Math.PI) / 180) <
            0.01;
        const xy = v.projection(center);
        if (!xy) {
          el.hidden = true;
          continue;
        }
        el.hidden = false;
        const [cx, cy] = v.projection.translate();
        const dx = xy[0] - cx,
          dy = xy[1] - cy;
        const length = Math.hypot(dx, dy);
        const angle = Math.atan2(dy, dx);
        const limit = Math.min(
          (cx - 16) / Math.max(0.0001, Math.abs(Math.cos(angle))),
          (cy - 16) / Math.max(0.0001, Math.abs(Math.sin(angle))),
        );
        const edge = hidden || length > limit;
        const radius = hidden
          ? Math.min(limit, v.projection.scale() - 6)
          : Math.min(length, limit);
        if (el.hasAttribute("data-edge") !== edge)
          el.toggleAttribute("data-edge", edge);
        if (edge) el.style.setProperty("--bearing", angle + "rad");
        let x = cx + radius * Math.cos(angle),
          y = cy + radius * Math.sin(angle);
        const slot = (x: number, y: number) =>
          Math.round(x / 15) + "," + Math.round(y / 15);
        const ox = x,
          oy = y;
        for (let j = 0; j < 10 && occupied.has(slot(x, y)); j++) {
          x = Math.min(
            cx * 2 - 10,
            Math.max(10, ox + Math.cos(j * 2.4) * (14 + j)),
          );
          y = Math.min(
            cy * 2 - 10,
            Math.max(10, oy + Math.sin(j * 2.4) * (14 + j)),
          );
        }
        occupied.add(slot(x, y));
        el.style.transform = "translate3d(" + x + "px," + y + "px,0)";
      }
    }
    position.current = paint;
    const aging = window.setInterval(() => {
      if (view && !document.hidden) paint(view);
    }, 60000);
    const key = "olric.help.liveUntil";
    let until = 0;
    function suspend(end: number) {
      until = end;
      try {
        localStorage.setItem(key, String(end));
      } catch {
        /* Private mode */
      }
    }
    function open() {
      try {
        until = Math.max(until, Number(localStorage.getItem(key)) || 0);
      } catch {
        /* Private mode */
      }
      if (Date.now() < until || document.hidden || !navigator.onLine) return;
      if (stopped || (ws && ws.readyState < 2)) return;
      const socket = new WebSocket(
        "wss://olric.app/live" + (joined ? "?resume=1" : ""),
      );
      ws = socket;
      clearTimeout(deadline);
      deadline = window.setTimeout(() => {
        if (ws === socket && socket.readyState === 0) socket.close();
      }, 6500);
      socket.onopen = () => {
        if (socket !== ws) return;
        clearTimeout(deadline);
        joined = true;
        stopCheck();
        heartbeat = window.setInterval(check, 25000);
      };
      socket.onmessage = (e) => {
        if (stopped || socket !== ws || typeof e.data !== "string") return;
        if (e.data === "pong") {
          clearTimeout(timeout);
          return;
        }
        let data: {
          history?: Point[];
          offset?: number;
          arrival: string | null;
          places: Place[];
          total: number;
        };
        try {
          data = JSON.parse(e.data);
        } catch {
          return;
        }
        if (Array.isArray(data.history) && data.offset !== undefined) {
          const start = data.offset;
          data.history.forEach((p, i) => {
            points[start + i] = p;
          });
          dirty = true;
          return;
        }
        if (
          !Array.isArray(data.places) ||
          !Number.isInteger(data.total) ||
          !layer.current
        )
          return;
        active.clear();
        for (const { slot, minute, center } of data.places) {
          if (slot === undefined || minute === undefined) continue;
          active.add(slot);
          if (!points[slot] || minute > points[slot][2]) {
            points[slot] = [...center, minute];
            dirty = true;
          }
        }
        save();
        retry = 0;
        connect(true);
        setTotal(data.total);
        setPlaces(data.places);
        const live = new Set<string>();
        for (const { key: iso, city, count, center } of data.places) {
          live.add(iso);
          const old = marks.get(iso);
          const fresh = iso === data.arrival;
          if (old && !fresh) {
            old.center = center;
            old.el.dataset.count = String(count);
            continue;
          }
          if (old) {
            clearTimeout(old.timer);
            old.el.remove();
          }
          const el = document.createElement("span");
          el.dataset.visit = city;
          el.dataset.count = String(count);
          el.hidden = true;
          el.appendChild(document.createElement("i"));
          layer.current.appendChild(el);
          if (fresh) {
            el.dataset.new = "1";
            update(iso);
            bump((n) => n + 1);
          }
          marks.set(iso, {
            el,
            center,
            timer: fresh
              ? window.setTimeout(() => {
                  delete el.dataset.new;
                }, 9000)
              : 0,
          });
        }
        for (const [iso, mark] of marks)
          if (!live.has(iso)) {
            clearTimeout(mark.timer);
            mark.el.remove();
            marks.delete(iso);
          }
        update((previous) =>
          live.has(previous) ? previous : live.values().next().value || "",
        );
        if (view) paint(view);
      };
      socket.onclose = (event) => {
        if (stopped || socket !== ws) return;
        clearTimeout(deadline);
        reset();
        if (event.code === 4008)
          return suspend((Math.floor(Date.now() / 86400000) + 1) * 86400000);
        if (retry >= 2) return suspend(Date.now() + 1800000);
        timer = window.setTimeout(
          open,
          Math.min(30000, 3000 * 3 ** retry++) + Math.random() * 600,
        );
      };
    }
    function pause() {
      clearTimeout(timer);
      clearTimeout(deadline);
      const prev = ws;
      ws = undefined;
      prev?.close();
      reset();
    }
    document.addEventListener("visibilitychange", check);
    timer = window.setTimeout(open, 0);
    window.addEventListener("pagehide", pause);
    window.addEventListener("pageshow", open);
    window.addEventListener("online", open);
    window.addEventListener("offline", pause);
    return () => {
      stopped = true;
      pause();
      document.removeEventListener("visibilitychange", check);
      clearInterval(aging);
      position.current = null;
      for (const mark of marks.values()) {
        clearTimeout(mark.timer);
        mark.el.remove();
      }
      window.removeEventListener("pagehide", pause);
      window.removeEventListener("pageshow", open);
      window.removeEventListener("online", open);
      window.removeEventListener("offline", pause);
    };
  }, [enabled, position]);
  if (!enabled) return null;
  const recent = places.find((p) => p.key === last);
  const unmapped = total - places.reduce((sum, p) => sum + p.count, 0);
  const unknown = {
    tr: "Şehir bilinmiyor",
    en: "City unavailable",
    de: "Stadt unbekannt",
    es: "Ciudad desconocida",
  }[lang];
  function name(p: Place) {
    const row = rows.get((codes as Record<string, string>)[p.country]);
    const country = row
      ? lang === "tr"
        ? row.name_tr
        : row.name_en
      : p.country;
    const repeated = places.some(
      (other) =>
        other.city === p.city &&
        other.country === p.country &&
        other.key !== p.key,
    );
    return [p.city, repeated ? p.region : "", country]
      .filter(Boolean)
      .join(", ");
  }
  return (
    <>
      <div className="pulse-layer" aria-hidden="true" ref={layer}>
        <canvas ref={trail} className="city-trail" />
      </div>
      {connected && (
        <div className="city-panel" ref={panel}>
          <button
            type="button"
            className={
              "visit-status" +
              (connected && flash
                ? flash % 2
                  ? " arriving"
                  : " arriving-again"
                : "")
            }
            data-total={total}
            data-connected={connected}
            title={labels[lang][2]}
            aria-expanded={expanded}
            onClick={() => toggle(!expanded)}
          >
            <i />
            {connected ? total + " " + countLabel : labels[lang][1]}
            {connected && <span> · {recent ? name(recent) : unknown}</span>}
            <b aria-hidden="true">{expanded ? "−" : "+"}</b>
          </button>
          {expanded && (
            <div className="city-list">
              <strong>{labels[lang][2]}</strong>
              <small>
                {
                  {
                    tr: "Beyaz · canlı / Mint · son 24 saat / Mavi · arşiv",
                    en: "White · live / Mint · past 24h / Blue · archive",
                    de: "Weiß · live / Mint · letzte 24 Std. / Blau · Archiv",
                    es: "Blanco · en vivo / Menta · últimas 24 h / Azul · archivo",
                  }[lang]
                }
              </small>
              {places.map((p) => (
                <div key={p.key}>
                  <span>{name(p)}</span>
                  <b>{p.count}</b>
                </div>
              ))}
              {unmapped > 0 && (
                <div>
                  <span>{unknown}</span>
                  <b>{unmapped}</b>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </>
  );
}
