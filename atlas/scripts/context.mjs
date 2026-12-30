import fs from "node:fs";
import world from "world-countries";
const read = (k) =>
  JSON.parse(
    fs.readFileSync("data/raw/" + k + ".json", "utf8").replace(/^\uFEFF/, ""),
  );
const wb = read("gdppc")[1],
  un = read("unpc"),
  eu = read("euro"),
  fx = read("rates")[1],
  imf = read("imfpc");
const regions = {
  ALA: "FI20",
  GLP: "FRY1",
  MTQ: "FRY2",
  GUF: "FRY3",
  REU: "FRY4",
  MYT: "FRY5",
};
const reviews = JSON.parse(
  fs.readFileSync("data/review-links.json", "utf8").replace(/^\uFEFF/, ""),
);
const local = {
  GGY: [
    2022,
    52800,
    "GBP",
    "Guernsey Parliament · ≈ £52.8k",
    "https://parliament.gg/parliamentary-business/assets/propositions/P2025-61#page=59",
  ],
  NIU: [
    2025,
    33568,
    "NZD",
    "Niue Statistics · 2024/25 (P) · FX 2025",
    "https://niuestatistics.nu/uncategorized/national-accounts-estimates-of-niue-2025/",
  ],
  SPM: [
    2025,
    39841,
    "EUR",
    "IEDOM · 2025 · population 01/2026",
    "https://www.iedom.fr/IMG/pdf/iedom_ra_eco_25_spm.pdf#page=11",
  ],
  BLM: [
    2014,
    38994,
    "EUR",
    "IEDOM · 2014",
    "https://www.iedom.fr/IMG/pdf/ra_iedom_2023_ed.2024_-_saint-barthelemy.pdf#page=30",
  ],
  BES: [
    2024,
    30200,
    "USD",
    "CBS",
    "https://www.cbs.nl/en-gb/figures/detail/85251ENG",
  ],
  SOL: [
    2024,
    912,
    "USD",
    "Somaliland GDP Report",
    "https://www.govsomaliland.org/uploads/files/2025/10/2025-10-27-05-14-44-7258-1761542084.pdf#page=6",
  ],
  SHN: [
    2024,
    11570,
    "USD",
    "St Helena · 2023/24",
    "https://www.sainthelena.gov.sh/statistical-update-gross-domestic-product-2/",
  ],
  FLK: [
    2023,
    83941,
    "GBP",
    "Falkland Islands National Accounts",
    "https://www.falklands.gov.fk/policy/downloads?catid=9&id=253%3Anational-accounts-2013-2023&task=download.send#page=12",
  ],
  JEY: [
    2023,
    63500,
    "GBP",
    "Statistics Jersey",
    "https://www.gov.je/news/2025/pages/ChamberofCommerceSpeechSeptember2025.aspx",
  ],
  GIB: [
    2025,
    85154,
    "GBP",
    "Gibraltar · 2025/26 · FX 2025",
    "https://www.gibraltar.gov.gi/statistics/key-indicators",
  ],
};
const names = {
  KAS: ["Siachen-Gletscher", "Glaciar de Siachen"],
  SOL: ["Somaliland", "Somalilandia"],
  CYN: ["Nordzypern", "Chipre del Norte"],
  KOS: ["Kosovo", "Kosovo"],
};
const display = ["de", "es"].map(
  (l) => new Intl.DisplayNames(l, { type: "region" }),
);
function lookup(c) {
  const id = c.iso3,
    w = world.find((x) => x.cca3 === id);
  const [name_de, name_es] =
    names[id] || display.map((d) => (w ? d.of(w.cca2) : c.name_en));
  const candidates = wb
    .filter(
      (r) => r.countryiso3code === (id === "KOS" ? "XKX" : id) && r.value > 0,
    )
    .map((r) => [
      +r.date,
      r.value,
      "USD",
      "World Bank",
      "https://data.worldbank.org/indicator/NY.GDP.PCAP.CD?locations=" +
        r.country.id,
    ]);
  const u = un.find((x) => x.code > 0 && x.code === Number(w?.ccn3));
  if (u)
    candidates.push([
      u.year,
      u.usd,
      "USD",
      "UN National Accounts",
      "https://unstats.un.org/unsd/snaama/Downloads",
    ]);
  if (regions[id])
    candidates.push([
      2024,
      eu.value[
        eu.dimension.geo.category.index[regions[id]] * eu.size.at(-1) +
          eu.dimension.time.category.index["2024"]
      ],
      "EUR",
      "Eurostat · " + regions[id],
      "https://ec.europa.eu/eurostat/databrowser/view/nama_10r_2gdp/default/table?lang=en",
    ]);
  if (local[id]) candidates.push(local[id]);
  if (!candidates.length && imf[id])
    candidates.push([
      2025,
      imf[id],
      "USD",
      "IMF WEO · NGDPDPC",
      "https://www.imf.org/external/datamapper/NGDPDPC@WEO/" + id,
    ]);
  const [year, value, unit, source, url] =
    candidates.sort((a, b) => b[0] - a[0])[0] || [];
  const rate =
    id === "BLM"
      ? 0.752728196932603
      : unit === "USD"
        ? 1
        : fx.find(
            (x) =>
              x.countryiso3code ===
                (unit === "EUR" ? "FRA" : unit === "NZD" ? "NZL" : "GBR") &&
              +x.date === year,
          )?.value;
  if (year && !(value > 0 && rate > 0)) throw Error(id);
  const weekly = { CCK: 741, CXR: 1233, NFK: 736 }[id];
  const aux_usd = weekly
    ? (weekly * 52) /
      fx.find((x) => x.countryiso3code === "AUS" && x.date === "2021").value
    : id === "CYN"
      ? 10055
      : null;
  return {
    review_url: reviews[id] || "",
    weekly_aud: weekly || null,
    aux_usd,
    name_de,
    name_es,
    gdp_usd: year ? value / rate : null,
    gdp_year: year || null,
    gdp_source: source || "",
    gdp_url: url || "",
    gdp_original: value || null,
    gdp_unit: unit || "",
    gdp_rate: rate || null,
  };
}
function quartile(a, p) {
  const i = (a.length - 1) * p,
    j = Math.floor(i);
  return a[j] + (i - j) * (a[Math.ceil(i)] - a[j]);
}
export function enrich(rows) {
  for (const c of rows) Object.assign(c, lookup(c));
  for (const c of rows) {
    const pool = rows.filter(
      (x) => x.gdp_usd && x.gdp_year >= 2023 && x.continent === c.continent,
    );
    const global =
      pool.length < 8 ||
      "UMI ATA BVT IOT ATF SGS HMD KAS".split(" ").includes(c.iso3);
    const a = (
      global ? rows.filter((x) => x.gdp_usd && x.gdp_year >= 2023) : pool
    )
      .map((x) => x.gdp_usd)
      .sort((a, b) => a - b);
    Object.assign(c, {
      benchmark: global ? "World" : c.continent,
      bench_n: a.length,
      q1: quartile(a, 0.25),
      median: quartile(a, 0.5),
      q3: quartile(a, 0.75),
      share_quartiles: [0.25, 0.5, 0.75].map((p) =>
        quartile(a.map((n) => 12 / n).reverse(), p),
      ),
    });
  }
}
export function macro(rows, write, out) {
  const countries = rows.map((c) => ({
    ...c,
    mode: "gdp",
    status: c.gdp_usd ? "computable" : "no_data",
    wage_year: c.gdp_year,
    wage_url: "",
    wage_lcu: null,
    ecb_rate_lcu_per_usd: null,
    hours_20usd: null,
    missing_reason_tr: "Yerel GSYH doğrulanamadı.",
    missing_reason_en: "Local GDP unavailable.",
  }));
  const n = countries.filter((x) => x.gdp_usd).length;
  write(out + "gdp.json", {
    mode: "gdp",
    countries,
    counts: {
      total: rows.length,
      computable: n,
      no_data: rows.length - n,
      missing_ilostat: 0,
      outdated_wage: 0,
      missing_ecb: 0,
    },
    sources: { natural_earth_url: "https://www.naturalearthdata.com/" },
  });
  const gaps = rows.filter((x) => !x.hours_20usd && !x.monthly_usd);
  console.log(
    "GDP",
    n,
    "new",
    gaps.filter((c) => c.gdp_usd).length,
    "remaining",
    gaps.filter((c) => !c.gdp_usd).map((c) => c.iso3),
  );
  write(
    "data/context-audit.json",
    gaps.map(
      ({
        iso3,
        name_tr,
        office,
        office_url,
        review_url,
        weekly_aud,
        aux_usd,
        gdp_url,
        gdp_source,
        gdp_usd,
        gdp_year,
        benchmark,
        bench_n,
        q1,
        median,
        q3,
      }) => ({
        iso3,
        name_tr,
        office,
        office_url,
        review_url,
        weekly_aud,
        aux_usd,
        gdp_url,
        gdp_source,
        gdp_usd,
        gdp_year,
        benchmark,
        bench_n,
        q1,
        median,
        q3,
      }),
    ),
  );
}
