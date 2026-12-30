import { enrich, macro } from "./context.mjs";
import { national, rateFor, info, monthlyURL, sesURL } from "./national.mjs";
import fs from "node:fs";
import { parse } from "csv-parse/sync";
import { execFileSync } from "node:child_process";
const raw = "data/raw/",
  out = "public/data/";
const ilo =
  "https://rplumber.ilo.org/data/indicator/?id=EAR_EHRA_SEX_CUR_NB_A&sex=SEX_T&classif1=CUR_TYPE_";
const urls = {
  "monthly-usd.csv": monthlyURL,
  "ses.json": sesURL,
  "ilostat-ear-ehra-lcu.csv": ilo + "LCU&timefrom=2015&format=.csv",
  "usd.csv": ilo + "USD&timefrom=2015&format=.csv",
  "sources.csv":
    "https://rplumber.ilo.org/metadata/dic/?var=source&lang=en&format=.csv",
  "rates.json":
    "https://api.worldbank.org/v2/country/all/indicator/PA.NUS.FCRF?date=2015:2025&format=json&per_page=5000",
  "ecb-eurofxref-daily.xml":
    "https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml",
};
if (process.argv.includes("--fetch")) {
  for (const [f, url] of Object.entries(urls)) {
    const content = execFileSync("curl", ["-fsSL", "--retry", "2", url], {
      maxBuffer: 20e6,
    });
    if (
      content.length < 500 ||
      !content
        .toString()
        .includes(
          f.endsWith("csv")
            ? "ref_area"
            : f === "ses.json"
              ? "indic_se"
              : f.endsWith("json")
                ? "PA.NUS.FCRF"
                : "gesmes:Envelope",
        )
    )
      throw Error(f);
    fs.writeFileSync(raw + f + ".new", content);
  }
  for (const f in urls) fs.renameSync(raw + f + ".new", raw + f);
}
const read = (f) => fs.readFileSync(f, "utf8"),
  write = (f, d) => fs.writeFileSync(f, JSON.stringify(d));
const csv = (f) =>
  parse(read(raw + f), { columns: true, bom: true, skip_empty_lines: true });
const registry = JSON.parse(read("data/registry.json"));
const leads = csv("sources.csv").filter((r) =>
  /^(LFS|ES|HIES) - /.test(r["source.label"]),
);
const sources = new Map(
  csv("sources.csv").map((r) => [r.ref_area + r.source, r["source.label"]]),
);
const wages = csv("ilostat-ear-ehra-lcu.csv").filter(
  (r) =>
    r.sex === "SEX_T" &&
    r.classif1 === "CUR_TYPE_LCU" &&
    +r.obs_value > 0 &&
    +r.time <= 2025,
);
wages.push(...national);
const usd = new Map(
  csv("usd.csv").map((r) => [r.ref_area + r.time + r.source, +r.obs_value]),
);
const [meta, fx] = JSON.parse(read(raw + "rates.json"));
if (meta.pages !== 1 || wages.length < 400) throw Error("Incomplete input");
const wb = new Map(
  fx
    .filter((r) => r.value > 0)
    .map((r) => [r.countryiso3code + r.date, r.value]),
);
const xml = read(raw + "ecb-eurofxref-daily.xml"),
  date = xml.match(/time='([^']+)'/)[1],
  rates = {
    EUR: 1,
    ...Object.fromEntries(
      [...xml.matchAll(/currency='(\w+)' rate='([.\d]+)'/g)].map((m) => [
        m[1],
        +m[2],
      ]),
    ),
  };
if (!rates.USD) throw Error("Missing USD");
const geo = new Set(
  JSON.parse(read(out + "countries-50m.geojson")).features.map(
    (f) => f.properties.iso3,
  ),
);
const all = [];
for (const mode of ["annual", "ecb", "2022", "2023", "2024", "2025"]) {
  const countries = registry
    .map((c) => {
      const id = c.iso3,
        rows = wages
          .filter((r) => r.ref_area === id && (!+mode || r.time === mode))
          .sort((a, b) => b.time - a.time);
      const r = rows[0],
        year = r ? +r.time : null,
        w = r ? +r.obs_value : null;
      const unit =
        {
          HRV: year < 2023 ? "HRK" : "EUR",
          BGR: year < 2026 ? "BGN" : "EUR",
          SLE: year < 2023 ? "SLL" : "SLE",
        }[id] ?? c.currency;
      const [avg, fx_name, fx_url] = rateFor(id, year, wb);
      const daily = mode === "ecb",
        check = r ? usd.get(id + year + r.source) : null;
      const conflict = rows.length > 1 && rows[1].time === r.time;
      const divergent = avg && check && Math.abs(w / avg / check - 1) > 0.05;
      let rate = daily ? rates[unit] / rates.USD || null : avg;
      let status = "computable",
        tr = "",
        en = "";
      if (!r) {
        status = "missing_ilostat";
        tr =
          "Seçilen dönemde ILOSTAT toplam saatlik kazanç serisinde kayıt yok.";
        en = "No total hourly earnings record for this period.";
      } else if (daily && year < 2023) {
        status = "outdated_wage";
        tr =
          year +
          " ücretini güncel kurla birleştirmiyoruz. Yıllık görünümü deneyin.";
        en = "Wage predates 2023. Try the annual view.";
      } else if (
        conflict ||
        !unit ||
        divergent ||
        ["ZWE", "VEN", "SLE", "SDN", "LBY", "IRN", "SYR"].includes(id)
      ) {
        status = "no_data";
        tr = conflict
          ? "Aynı yıl birden çok ücret kaynağı var. İnceleme bekliyor."
          : "Para birimi veya döviz dönüşümü bağımsız doğrulama bekliyor.";
        en = "Multiple sources or currency conversion pending review.";
        rate = null;
      } else if (!rate) {
        status = "missing_ecb";
        tr = daily
          ? "ECB bu para birimi için kur sağlamıyor. Yıllık görünümü deneyin."
          : "Bu ücret yılı için Dünya Bankası yıllık kuru yok.";
        en = daily
          ? "No ECB rate. Try annual view."
          : "Missing World Bank rate for this wage year.";
      }
      return {
        ...c,
        ...info(id, sources),
        fx_name: daily ? "ECB" : fx_name,
        fx_url: daily ? "" : fx_url,
        wage_url: r?.url || "",
        period_tr: r?.tr || "",
        period_en: r?.en || "",
        candidates: leads
          .filter((v) => v.ref_area === id)
          .map((v) => v.source + " " + v["source.label"])
          .join(" | "),
        mode,
        currency: unit,
        geometry: geo.has(id),
        status,
        wage_lcu: w,
        wage_year: year,
        wage_source_code: r?.source || null,
        survey: r?.url
          ? r.source
          : r
            ? sources.get(id + r.source) || null
            : null,
        wage_indicator: r?.indicator || null,
        wage_obs_status: r?.obs_status || "",
        notes: r ? [r.note_source, r.note_indicator].join(" ") : "",
        ecb_rate_lcu_per_usd: rate,
        ecb_date: daily ? date : year ? String(year) : null,
        hours_20usd: status === "computable" ? (20 * rate) / w : null,
        missing_reason_tr: tr,
        missing_reason_en: en,
        ilo_usd: check ?? null,
        wb_rate: avg,
      };
    })
    .sort((a, b) => a.name_tr.localeCompare(b.name_tr, "tr"));
  enrich(countries);
  const counts = {
    total: countries.length,
    computable: 0,
    outdated_wage: 0,
    missing_ecb: 0,
    missing_ilostat: 0,
    no_data: 0,
  };
  for (const c of countries) counts[c.status]++;
  console.log(
    mode,
    counts.computable,
    countries.filter((c) => c.wage_year).length,
  );
  if (mode === "annual") {
    macro(countries, write, out);
    const mc = countries.map((c) => ({
      ...c,
      mode: "monthly",
      wage_year: c.monthly_year,
      wage_lcu: null,
      hours_20usd: null,
      ecb_rate_lcu_per_usd: null,
      ecb_date: null,
      wage_indicator: "EAR_EMTA_SEX_CUR_NB_A",
      status: c.monthly_usd ? "computable" : "missing_ilostat",
      missing_reason_tr: c.monthly_usd
        ? ""
        : "Bu bölgede doğrulanabilir aylık USD kazancı bulunamadı.",
      missing_reason_en: c.monthly_usd
        ? ""
        : "No qualifying monthly earnings in USD.",
    }));
    const valid = mc.filter((c) => c.monthly_usd).length;
    write(out + "monthly.json", {
      mode: "monthly",
      countries: mc,
      counts: {
        total: mc.length,
        computable: valid,
        missing_ilostat: mc.length - valid,
        outdated_wage: 0,
        missing_ecb: 0,
        no_data: 0,
      },
      sources: {
        ilostat_url: monthlyURL,
        natural_earth_url: "https://www.naturalearthdata.com/",
      },
    });
  }
  all.push(...countries);
  write(out + mode + ".json", {
    mode,
    schema_version: "2",
    generated_at: date,
    reference_budget_default_usd: 20,
    last_completed_year: 2025,
    min_fresh_year: 2023,
    ecb_date: date,
    ecb_usd_per_eur: rates.USD,
    sources: {
      ilostat_url: urls["ilostat-ear-ehra-lcu.csv"],
      ecb_url:
        mode === "ecb" ? urls["ecb-eurofxref-daily.xml"] : urls["rates.json"],
      natural_earth_url: "https://www.naturalearthdata.com/",
    },
    counts,
    countries,
  });
}
const fields = Object.keys(all[0]);
const report = [
  fields.join(","),
  ...all.map((r) =>
    fields
      .map((k) => '"' + String(r[k] ?? "").replaceAll('"', '""') + '"')
      .join(","),
  ),
].join("\r\n");
for (const dir of ["data/"])
  fs.writeFileSync(dir + "coverage.csv", "\ufeff" + report);
write(out + "sources.json", urls);
await import("./audit.mjs");


