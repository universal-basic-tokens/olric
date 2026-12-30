import { expect, it } from "vitest";
import { reserve } from "../scripts/help-worker.mjs";
it("caps admissions including resumes and resets at UTC midnight", () => {
  const map = new Map<string, unknown>();
  const kv = { get: map.get.bind(map), put: map.set.bind(map) };
  for (let i = 0; i < 10000; i++)
    if (!reserve(kv, 86399999)) throw Error("early stop");
  expect(reserve(kv, 86399999)).toBe(false);
  expect(reserve(kv, 86400000)).toBe(true);
  expect(map.size).toBe(1);
});

import { remember, restore, cityFromEdge } from "../scripts/help-worker.mjs";
it("preserves cities across sleep and reactivates one slot after a day", () => {
  const map = new Map<string, unknown>();
  const kv = { get: map.get.bind(map), put: map.set.bind(map) };
  const place = cityFromEdge({
    country: "TR",
    city: "Ankara",
    latitude: "39.9",
    longitude: "32.9",
  })!;
  const points: number[][] = [];
  for (let i = 0; i < 202; i++)
    remember(kv, points, { ...place, key: String(i) }, 0);
  const saved = restore(kv, 202);
  expect(saved).toEqual(points);
  const back = remember(kv, saved, { ...place, key: "101" }, 90000000);
  expect(back.slot).toBe(101);
  expect(back.minute).toBe(1500);
  expect(restore(kv, 202)[101]).toEqual([32.9, 39.9, 1500]);
  expect(map.get("city-count")).toBe(202);
});
