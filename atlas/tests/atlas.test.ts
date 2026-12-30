import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  canCompareRatio,
  computeRequiredHours,
  formatHoursMinutes,
  getCountryFillColor,
} from "../src/utils/calc";
import type { AtlasPayload, CountryRecord } from "../src/types";

describe("Calculation & formatting rules (plan.json)", () => {
  it("computes H = B * R / W with full precision", () => {
    expect(computeRequiredHours(20, 40, 200)).toBeCloseTo(4, 10);
    expect(computeRequiredHours(20, 2, 20)).toBeCloseTo(2, 10);
    expect(computeRequiredHours(20, 41, 200)).toBeCloseTo(4.1, 10);
  });

  it("returns null for zero, negative, or missing inputs (never assigns 0 hours)", () => {
    expect(computeRequiredHours(0, 40, 200)).toBeNull();
    expect(computeRequiredHours(-5, 40, 200)).toBeNull();
    expect(computeRequiredHours(20, 0, 200)).toBeNull();
    expect(computeRequiredHours(20, 40, 0)).toBeNull();
    expect(computeRequiredHours(20, null, 200)).toBeNull();
    expect(computeRequiredHours(20, 40, null)).toBeNull();
  });

  it("rounds total minutes for TR and EN display", () => {
    expect(formatHoursMinutes(4.1, "tr")).toBe("4 sa. 6 dk.");
    expect(formatHoursMinutes(4.1, "en")).toBe("4h 6m");
    expect(formatHoursMinutes(0.4599, "tr")).toBe("28 dk.");
    expect(formatHoursMinutes(null, "tr")).toBe("—");
  });

  it("hides comparison ratio when wage years differ or status is not computable", () => {
    const base: CountryRecord = {
      iso3: "TUR",
      name_tr: "Türkiye",
      name_en: "Turkey",
      continent: "Asia",
      center: [35, 39],
      status: "computable",
      currency: "TRY",
      ecb_rate_lcu_per_usd: 42.8,
      ecb_date: "2026-12-28",
      wage_lcu: 240.926,
      wage_year: 2025,
      wage_indicator: "EAR_EHRA_SEX_CUR_NB",
      wage_source_code: "BA:622",
      wage_obs_status: "",
      hours_20usd: 3.55,
      missing_reason_tr: "",
      missing_reason_en: "",
    };
    const sameYear = { ...base, iso3: "FRA", wage_year: 2025 };
    const diffYear = { ...base, iso3: "IDN", wage_year: 2024 };
    const outdated = { ...base, iso3: "DEU", status: "outdated_wage" as const, wage_year: 2022 };

    expect(canCompareRatio(base, sameYear)).toBe(true);
    expect(canCompareRatio(base, diffYear)).toBe(false);
    expect(canCompareRatio(base, outdated)).toBe(false);
  });
});

describe("Generated atlas dataset integrity", () => {
  const atlasPath = resolve(process.cwd(), "public/data/ecb.json");
  const payload = JSON.parse(readFileSync(atlasPath, "utf-8")) as AtlasPayload;

  it("counts match total countries", () => {
    const sum =
      payload.counts.computable +
      payload.counts.outdated_wage +
      payload.counts.missing_ecb +
      payload.counts.missing_ilostat +
      payload.counts.no_data;
    expect(sum).toBe(payload.counts.total);
    expect(payload.countries.length).toBe(payload.counts.total);
    expect(payload.counts.total).toBeGreaterThan(200);
  });

  it("enforces freshness and non-null reasons on all countries", () => {
    for (const c of payload.countries) {
      if (c.status === "computable") {
        expect(c.wage_year).toBeGreaterThanOrEqual(payload.min_fresh_year);
        expect(c.hours_20usd).not.toBeNull();
        expect(c.hours_20usd!).toBeGreaterThan(0);
        expect(getCountryFillColor(c, 20)).toMatch(/^#/);
      } else {
        expect(c.hours_20usd).toBeNull();
        expect(c.missing_reason_tr.length).toBeGreaterThan(10);
        expect(c.missing_reason_en.length).toBeGreaterThan(10);
      }
    }
  });

  it("includes Turkey (TUR) as computable with verified 2025 ILOSTAT and ECB data", () => {
    const tur = payload.countries.find((c) => c.iso3 === "TUR");
    expect(tur).toBeDefined();
    expect(tur!.status).toBe("computable");
    expect(tur!.wage_year).toBe(2025);
    expect(tur!.currency).toBe("TRY");
  });
});
describe("Published snapshots",()=>{
 for(const mode of ["annual","ecb","2022","2023","2024","2025"]){
  it(mode,()=>{
   const data=JSON.parse(readFileSync(resolve("public/data/"+mode+".json"),"utf8"))
   expect(new Set(data.countries.map((c:CountryRecord)=>c.iso3)).size).toBe(253)
   expect(data.countries.filter((c:{un_m49:boolean})=>c.un_m49)).toHaveLength(248)
   for(const c of data.countries){
    if(c.status!=="computable"){expect(c.hours_20usd).toBeNull();continue}
    if(mode!=="ecb") expect(String(c.wage_year)).toBe(c.ecb_date)
    if(Number(mode))expect(c.wage_year).toBe(Number(mode))
    expect(c.hours_20usd).toBeCloseTo(20*c.ecb_rate_lcu_per_usd/c.wage_lcu,9)
   }
  })
 }
})

describe("Supplementary data",()=>{
 const read=(name:string)=>JSON.parse(readFileSync(resolve("public/data/"+name+".json"),"utf8")) as AtlasPayload
 const annual=read("annual"),monthly=read("monthly")
 it("separates monthly observations from hourly results",()=>{
   for(const c of monthly.countries){
    expect(c.hours_20usd).toBeNull()
    expect(c.status==="computable").toBe(Boolean(c.monthly_usd))
   }
 })
 it("preserves sources and excludes supplemental ratio comparisons",()=>{
   for(const c of annual.countries.filter(c=>c.wage_url)){
    expect(c.period_tr).toBeTruthy()
    expect(c.wage_url).toMatch(/^https:/)
    expect(canCompareRatio(c,c)).toBe(false)
   }
 })
 it("derives Japan from the published matching hours and earnings",()=>{
   expect(annual.countries.find(c=>c.iso3==="JPN")?.wage_lcu).toBeCloseTo(355941/135.1,8)
 })
 it("keeps missing results empty for all currency conflicts",()=>{
  for(const c of annual.countries.filter(c=>c.status!=="computable")) expect(c.hours_20usd).toBeNull()
 })
})
