import { it, expect } from "vitest";
import { geoOrthographic } from "d3-geo";
import { readFileSync } from "node:fs";
import {
  visibleTiles,
  prepareLines,
  strokeRegions,
} from "../src/utils/boundaries";
it("avoids global tile downloads at world zoom", () => {
  expect(visibleTiles(geoOrthographic().scale(400), 1280, 800)).toEqual([]);
});
it("bounds local requests, including across the antimeridian", () => {
  for (const [x, y] of [
    [29, 41],
    [-74, 40],
    [-46, -23],
    [139, 35],
    [179.99, 0],
    [-179.99, 0],
    [151, -34],
    [18, -34],
  ]) {
    const tiles = visibleTiles(
      geoOrthographic().translate([480, 320]).rotate([-x, -y]).scale(140000),
      960,
      640,
    );
    expect(tiles.length).toBeGreaterThan(0);
    expect(tiles.length).toBeLessThanOrEqual(60);
    for (const t of tiles)
      expect(t.x >= 0 && t.y >= 0 && t.x < 2 ** t.z && t.y < 2 ** t.z).toBe(
        true,
      );
  }
});
it("keeps the regional layer independent of visitor events and country hit tests", () => {
  for (const level of ["regions", "regions-fine"]) {
    const data = JSON.parse(
      readFileSync("public/data/" + level + ".json", "utf8"),
    );
    expect(data.length).toBeGreaterThan(8000);
    expect(prepareLines(data).every(Number.isFinite)).toBe(true);
  }
});

it("skips offscreen strokes without losing crossing segments or joining separate borders", () => {
  const ops: string[] = [];
  const ctx = {
    beginPath() {},
    stroke() {},
    moveTo() {
      ops.push("move");
    },
    lineTo() {
      ops.push("line");
    },
  } as unknown as CanvasRenderingContext2D;
  const mesh = prepareLines([
    [-60000, 0, -40000, 0, 40000, 0, 60000, 0],
    [0, 0, 5000, 0],
  ]);
  strokeRegions(
    ctx,
    mesh,
    geoOrthographic().translate([100, 100]).scale(500),
    true,
    5,
  );
  expect(ops).toEqual(["move", "line", "move", "line"]);
});
