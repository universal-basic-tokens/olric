import { expect, it } from "vitest";
import { readFileSync } from "node:fs";
import type { AtlasPayload } from "../src/types";
import {
  metricValue,
  canCompareRatio,
  hasAlternative,
} from "../src/utils/calc";
import { UI_TEXT } from "../src/i18n/translations";
const rows = (id: string) =>
  (
    JSON.parse(
      readFileSync("public/data/" + id + ".json", "utf8"),
    ) as AtlasPayload
  ).countries;
const annual = rows("annual"),
  macro = rows("gdp");
it("tracks every area without substituting a wage", () => {
  expect(annual.filter((c) => c.hours_20usd || c.monthly_usd)).toHaveLength(
    167,
  );
  expect(annual.filter((c) => c.hours_20usd || hasAlternative(c))).toHaveLength(
    241,
  );
  for (const c of annual) {
    expect(c.name_de && c.name_es).toBeTruthy();
    if (!c.hours_20usd) expect(metricValue(c, 20)).toBeNull();
    if (!c.hours_20usd && !hasAlternative(c))
      expect(c.review_url).toMatch(/^https:/);
  }
});
it("keeps GDP, wages and regional benchmarks separate", () => {
  expect(macro.filter((c) => c.gdp_usd)).toHaveLength(235);
  for (const c of macro) {
    expect(canCompareRatio(c, c)).toBe(false);
    expect(c.hours_20usd).toBeNull();
    if (c.gdp_usd) {
      expect(metricValue(c, 20)).toBeCloseTo(24000 / c.gdp_usd);
      expect(c.gdp_url).toMatch(/^https:/);
      expect(c.gdp_usd).toBeCloseTo(c.gdp_original! / c.gdp_rate!);
    } else expect(metricValue(c, 20)).toBeNull();
    const [a, b, d] = c.share_quartiles!;
    expect(a > 0 && a <= b && b <= d && c.bench_n! >= 8).toBe(true);
  }
});
it("translates all interface strings", () => {
  expect(Object.keys(UI_TEXT)).toEqual(["tr", "en", "de", "es"]);
  for (const t of Object.values(UI_TEXT))
    expect(Object.values(t).every(Boolean)).toBe(true);
});
it("uses the collective CBS series and nominal Niue figures", () => {
  expect(macro.find((c) => c.iso3 === "BES")?.gdp_usd).toBe(30200);
  expect(macro.find((c) => c.iso3 === "NIU")?.gdp_original).toBe(33568);
});
