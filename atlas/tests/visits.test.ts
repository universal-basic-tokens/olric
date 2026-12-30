import { expect, it } from "vitest";
import worker, { cityFromEdge, snapshot } from "../scripts/help-worker.mjs";

async function connect(
  country: string,
  query = "",
  origin = "https://olric.app",
  location: Record<string, string> = {},
) {
  const req = Object.assign(
    new Request("https://olric.app/live" + query, {
      headers: {
        Origin: origin,
        Upgrade: "websocket",
        "X-Visit-Place": "FAKE",
        "CF-Connecting-IP": "192.0.2.1",
      },
    }),
    { cf: { country, ...location } },
  );
  const room = {
    fetch: (_: string, opts: { headers: Headers }) =>
      new Response(JSON.stringify(Object.fromEntries(opts.headers))),
  };
  return worker.fetch(req, {
    VISITS: { idFromName: () => 1, get: () => room },
  });
}
const a = {
  country: "TR",
  city: "İstanbul",
  regionCode: "34",
  latitude: "41.0142",
  longitude: "28.9768",
};
const b = {
  country: "TR",
  city: "Ankara",
  regionCode: "06",
  latitude: "39.93",
  longitude: "32.85",
};
it("uses only edge geography, rounds coordinates and preserves Unicode", async () => {
  const headers = await (
    await connect("TR", "?city=Berlin", undefined, a)
  ).json();
  expect(Object.keys(headers).sort()).toEqual(["upgrade", "x-visit-place"]);
  const place = JSON.parse(decodeURIComponent(headers["x-visit-place"]));
  expect(place.city).toBe("İstanbul");
  expect(place.center).toEqual([29, 41]);
  expect(
    await (await connect("TR", "?resume=1", undefined, a)).json(),
  ).toHaveProperty("x-resume", "1");
});
it("groups by city and region while counting connections without location", () => {
  const places = [
    a,
    b,
    { ...a, longitude: "29.12345" },
    { ...b, regionCode: "07" },
    {},
  ];
  const result = snapshot(
    places.map((x) => ({
      deserializeAttachment: () => ({ place: cityFromEdge(x) }),
    })),
    null,
  );
  expect(result.total).toBe(5);
  expect(result.places.map((x) => x.count)).toEqual([2, 1, 1]);
  expect(result.arrival).toBeNull();
});
it("never invents a city or coordinates", async () => {
  for (const patch of [
    { city: "" },
    { country: "XX" },
    { latitude: "92" },
    { longitude: "" },
    { longitude: "not-a-number" },
  ]) {
    expect(cityFromEdge({ ...a, ...patch })).toBeNull();
  }
  expect(await (await connect("TR")).json()).toEqual({ upgrade: "websocket" });
});
it("rejects unrelated origins", async () => {
  expect((await connect("TR", "", "https://example.com")).status).toBe(403);
});

it("retires the old page, data and socket", async () => {
  const env = {
    VISITS: {
      idFromName: () => 1,
      get: () => {
        throw Error("unexpected room");
      },
    },
  };
  for (const path of ["/help", "/help/"]) {
    const r = await worker.fetch(new Request("https://olric.app" + path), env);
    expect(r.status).toBe(301);
    expect(r.headers.get("location")).toBe("https://olric.app/");
  }
  for (const path of ["/help/live", "/help/data/annual.json"])
    expect(
      (await worker.fetch(new Request("https://olric.app" + path), env)).status,
    ).toBe(404);
});
