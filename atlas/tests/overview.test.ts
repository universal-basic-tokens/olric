import { expect, it } from "vitest";
import { overviewRing } from "../src/utils/sphere";

it("preserves small islands, endpoints, and the full-resolution geometry", () => {
  const small = new Float64Array([
    0, 0, 1, 0.01, 0, 0.999, 0.01, 0.01, 0.999, 0, 0, 1,
  ]);
  expect(overviewRing(small)).toBe(small);
  const points = [];
  for (let j = 0; j <= 360; j++) {
    const angle = (j * Math.PI) / 180;
    points.push(
      0.25 * Math.cos(angle),
      0.25 * Math.sin(angle),
      Math.sqrt(1 - 0.25 ** 2),
    );
  }
  const input = new Float64Array(points);
  const reduced = overviewRing(input);
  expect(reduced.length).toBeLessThan(input.length / 2);
  expect(Array.from(input)).toEqual(points);
  expect(reduced.slice(0, 3)).toEqual(input.slice(0, 3));
  expect(reduced.slice(-3)).toEqual(input.slice(-3));
  for (let i = 0; i < input.length; i += 3) {
    let min = Infinity;
    for (let k = 3; k < reduced.length; k += 3) {
      const x = reduced[k - 3],
        y = reduced[k - 2],
        dx = reduced[k] - x,
        dy = reduced[k + 1] - y;
      const t = Math.max(
        0,
        Math.min(
          1,
          ((input[i] - x) * dx + (input[i + 1] - y) * dy) / (dx * dx + dy * dy),
        ),
      );
      min = Math.min(
        min,
        Math.hypot(x + t * dx - input[i], y + t * dy - input[i + 1]),
      );
    }
    expect(min * 500).toBeLessThanOrEqual(0.55);
  }
});
