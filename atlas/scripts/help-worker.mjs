// Only the Worker can call this binding. Only anonymous city aggregates persist.
// Do not transfer IP, network attributes or fine-grained coordinates to the room.
export function cityFromEdge(cf) {
  const { city, country, regionCode, latitude, longitude } = cf ?? {};
  if (
    !/^[A-Z]{2}$/.test(country) ||
    country === "XX" ||
    typeof city !== "string"
  )
    return null;
  const name = city.normalize("NFC").trim().replace(/\s+/g, " ");
  if (
    !name ||
    name.length > 96 ||
    /^(unknown|n\/a|undefined|null)$/i.test(name)
  )
    return null;
  if (
    ![longitude, latitude].every(
      (x) => typeof x === "string" && /^-?\d+(\.\d+)?$/.test(x),
    )
  )
    return null;
  const lon = Number(longitude),
    lat = Number(latitude);
  if (Math.abs(lon) > 180 || Math.abs(lat) > 90 || (!lon && !lat)) return null;
  const region =
    typeof regionCode === "string" ? regionCode.trim().slice(0, 12) : "";
  const key = JSON.stringify([country, region, name.toLowerCase()]);
  return {
    key,
    country,
    region,
    city: name,
    center: [Math.round(lon * 10) / 10, Math.round(lat * 10) / 10],
  };
}
export function snapshot(active, arrival) {
  const cities = new Map();
  for (const ws of active) {
    const place = ws.deserializeAttachment()?.place;
    if (!place) continue;
    const group = cities.get(place.key);
    if (group) group.count++;
    else cities.set(place.key, { ...place, count: 1 });
  }
  return { arrival, places: Array.from(cities.values()), total: active.length };
}
// One global SQLite-backed room. Budget cold archive loads as well as admissions.
const DAILY_LIMIT = 10000;
export function reserve(kv, now = Date.now(), pages = 0) {
  const day = Math.floor(now / 86400000);
  const saved = kv.get("pulse-budget");
  const used = saved?.day === day ? saved.used : 0;
  const reads = (saved?.day === day ? (saved.reads ?? 0) : 0) + pages * 2 + 4;
  if (used >= DAILY_LIMIT || reads > 3500000) return false;
  kv.put("pulse-budget", { day, used: used + 1, reads });
  return true;
}
// Fixed-size numeric pages avoid scanning a row per city after hibernation.
// City key -> stable slot. No device IDs, address or individual visit log.
const PAGE = 100;
export function remember(kv, points, place, now = Date.now()) {
  const key = "city:" + place.key;
  let id = kv.get(key);
  if (id === undefined) {
    id = points.length;
    kv.put(key, id);
    kv.put("city-count", id + 1);
  }
  const page = Math.floor(id / PAGE);
  const previous = points[id];
  // Keep a stable city center even when different networks resolve differently.
  const entry = [
    previous?.[0] ?? place.center[0],
    previous?.[1] ?? place.center[1],
    Math.floor(now / 60000),
  ];
  if (previous?.[2] !== entry[2]) {
    points[id] = entry;
    kv.put("points:" + page, points.slice(page * PAGE, (page + 1) * PAGE));
  }
  return { ...place, center: entry.slice(0, 2), slot: id, minute: entry[2] };
}
export function restore(kv, count) {
  const points = [];
  for (let page = 0; page < Math.ceil(count / PAGE); page++)
    points.push(...kv.get("points:" + page));
  if (points.length !== count) throw new Error("Incomplete city archive");
  return points;
}
export class VisitRoom {
  constructor(ctx) {
    this.ctx = ctx;
    ctx.setWebSocketAutoResponse(
      new WebSocketRequestResponsePair("ping", "pong"),
    );
  }
  fetch(req) {
    const [client, server] = Object.values(new WebSocketPair());
    const day = Math.floor(Date.now() / 86400000);
    const value = req.headers.get("X-Visit-Place");
    let place = value ? JSON.parse(decodeURIComponent(value)) : null;
    if (this.blocked !== day) {
      try {
        const kv = this.ctx.storage.kv;
        const count = this.points?.length ?? kv.get("city-count") ?? 0;
        if (!reserve(kv, Date.now(), this.points ? 0 : Math.ceil(count / PAGE)))
          this.blocked = day;
        else {
          this.points ??= restore(kv, count);
          if (place) place = remember(kv, this.points, place);
        }
      } catch {
        this.blocked = day;
      }
    }
    if (this.blocked === day) {
      for (const ws of this.ctx.getWebSockets()) {
        if (ws.readyState === 1) ws.close(4008, "daily-limit");
      }
      server.accept();
      server.close(4008, "daily-limit");
      return new Response(null, { status: 101, webSocket: client });
    }
    this.ctx.acceptWebSocket(server);
    for (let i = 0; i < this.points.length; i += 2000)
      server.send(
        JSON.stringify({ offset: i, history: this.points.slice(i, i + 2000) }),
      );
    server.serializeAttachment({ place });
    this.broadcast(req.headers.has("X-Resume") ? null : (place?.key ?? null));
    return new Response(null, { status: 101, webSocket: client });
  }
  broadcast(arrival = null, closed = null) {
    if (this.blocked === Math.floor(Date.now() / 86400000)) return;
    const active = this.ctx
      .getWebSockets()
      .filter((ws) => ws !== closed && ws.readyState === 1);
    const payload = JSON.stringify(snapshot(active, arrival));
    for (const ws of active) {
      try {
        ws.send(payload);
      } catch {
        /* Socket closed during broadcast. */
      }
    }
  }
  webSocketMessage(ws) {
    ws.close(1008, "Read only");
  }
  webSocketClose(ws, code) {
    this.broadcast(null, ws);
    if (ws.readyState < 2) ws.close(code === 1000 ? 1000 : 1001);
  }
  webSocketError(ws) {
    this.broadcast(null, ws);
    if (ws.readyState < 2) ws.close(1011);
  }
}
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/help" || url.pathname === "/help/")
      return Response.redirect(url.origin + "/", 301);
    if (url.pathname === "/live") {
      if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket")
        return new Response(null, { status: 426 });
      if (request.headers.get("Origin") !== url.origin)
        return new Response(null, { status: 403 });
      const place = cityFromEdge(request.cf);
      const headers = new Headers({ Upgrade: "websocket" });
      if (place)
        headers.set("X-Visit-Place", encodeURIComponent(JSON.stringify(place)));
      if (url.searchParams.has("resume")) headers.set("X-Resume", "1");
      const room = env.VISITS.get(env.VISITS.idFromName("atlas"));
      return room.fetch("https://room.internal/open", { headers });
    }
    if (/^\/(help|data|flags)(\/|$)/.test(url.pathname))
      return new Response(null, { status: 404 });
    // Preserve pre-existing Pages paths outside the atlas.
    return fetch(request);
  },
};
