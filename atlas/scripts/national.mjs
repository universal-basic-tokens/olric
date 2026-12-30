import fs from "node:fs";
import { parse } from "csv-parse/sync";
const read = (p) => JSON.parse(fs.readFileSync("data/" + p, "utf8"));
const ses = read("raw/ses.json"),
  offices = read("office-checks.json");
export const monthlyURL =
  "https://rplumber.ilo.org/data/indicator/?id=EAR_EMTA_SEX_CUR_NB_A&sex=SEX_T&classif1=CUR_TYPE_USD&timefrom=2015&format=.csv";
export const sesURL =
  "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/earn_ses22_17?lang=en&sex=T&indic_se=ERN&l_serv=TOTAL&sizeclas=GE10&nace_r2=B-S_X_O&unit=NAC";
const records = [
  [
    "AIA",
    2025,
    29.56,
    "Anguilla Statistics · ALFS 2025",
    "İşgücü araştırması · ortalama",
    "Labour Force Survey · mean",
    "https://statistics.gov.ai/PublishedDocuments/1.4.1.0%20-%20Anguilla%20Labour%20Force%20Survey%20%28ALFS%29%20Report%2C%202025.pdf#page=59",
  ],
  [
    "CMR",
    2021,
    589.6,
    "INS EESI 3 · 5.4.1",
    "EESI 3 · ortalama saatlik ödeme",
    "EESI 3 · mean hourly pay",
    "https://ins-cameroun.cm/wp-content/uploads/2025/07/Factbook_Cameroon_Fr_2025_01_17.pdf#page=108",
  ],
  [
    "JPN",
    2025,
    355941 / 135.1,
    "MHLW · Monthly Labour Survey",
    "Hesaplanmış · 355.941 JPY ÷ 135,1 fiilî saat · 5+ çalışan",
    "Derived · JPY 355,941 ÷ 135.1 actual hours · 5+ staff",
    "https://www.mhlw.go.jp/toukei/itiran/roudou/monthly/r07/25cr/dl/pdf25cr.pdf#page=8",
  ],
  [
    "DEU",
    2025,
    26.76,
    "Destatis",
    "Nisan · istihdam edilenler",
    "April · employee jobs",
    "https://www.destatis.de/DE/Themen/Arbeit/Arbeitsmarkt/Indikatoren-Qualitaet-Arbeit/Dimension-2/stundenlohnl.html",
  ],
  [
    "AUS",
    2025,
    47.9,
    "ABS EEH",
    "Mayıs · yönetici olmayanların nakit kazancı",
    "May · non-managerial cash earnings",
    "https://www.abs.gov.au/media-centre/media-releases/hourly-gender-pay-gap-84-may-2025",
  ],
  [
    "KAZ",
    2025,
    2334,
    "BNS",
    "Nisan ayının tamamında çalışanlar",
    "Employees working all of April",
    "https://stat.gov.kz/en/industries/labor--income/stat-wags/publications/458522/",
  ],
  [
    "NZL",
    2025,
    43.99,
    "Stats NZ QES",
    "Son çeyrek · normal mesai",
    "December quarter · ordinary time",
    "https://www.stats.govt.nz/information-releases/labour-market-statistics-december-2025-quarter/",
  ],
  [
    "POL",
    2024,
    49.62,
    "GUS SES",
    "Ekim · en az 10 çalışanlı işyerleri",
    "October · employers with 10+ staff",
    "https://stat.gov.pl/files/gfx/portalinformacyjny/pl/defaultaktualnosci/5474/4/12/1/analizy_i_raporty_statystycznne_struktura_wynagrodzen_wedlug_zawodow.pdf#page=25",
  ],
  [
    "GUM",
    2025,
    22.21,
    "BLS OEWS",
    "Mayıs · tüm meslekler",
    "May · all occupations",
    "https://www.bls.gov/regions/west/news-release/2026/occupationalemploymentandwages_guam_20260618.htm",
  ],
  [
    "VIR",
    2025,
    25.35,
    "BLS OEWS",
    "Mayıs · tüm meslekler",
    "May · all occupations",
    "https://www.bls.gov/regions/northeast/news-release/2026/occupationalemploymentandwages_virginislands_20260615.htm",
  ],
  ...Object.entries({ DNK: "DK", HRV: "HR", POL: "PL" }).map(([id, code]) => [
    id,
    2022,
    ses.value[ses.dimension.geo.category.index[code]],
    "Eurostat SES",
    "10+ çalışan · B–S, kamu yönetimi hariç",
    "10+ employees · B–S excluding public administration",
    sesURL,
  ]),
];
export const national = records.map(
  ([ref_area, time, obs_value, source, tr, en, url]) => ({
    ref_area,
    time: String(time),
    obs_value,
    source,
    tr,
    en,
    url,
    indicator: source === "Eurostat SES" ? "earn_ses22_17" : "NATIONAL_HOURLY",
    note_source: source,
    note_indicator: tr,
  }),
);
const notes = {
  JEY: [
    "Haziran 2024 · Tam zaman eşdeğeri haftalık ortalama 1.000 GBP.",
    "June 2024 · GBP 1,000 per week per full-time equivalent.",
    "https://www.gov.je/SiteCollectionDocuments/Government%20and%20administration/Average%20Earnings%20Index%20June%202024.pdf#page=8",
  ],
  CYM: [
    "2023 · Meslek bazlı aylık kazanç tabloları. Tek bir ulusal saatlik ortalama alınmadı.",
    "2023 · Monthly occupation tables, no national hourly mean used.",
    "https://www.eso.ky/storage/page_docums/uploadFilePdf/808/The%20Cayman%20Islands%27%20Occupational%20Wage%20Survey%202023%20Report.pdf",
  ],
  HKG: [
    "2025 · Medyan saatlik ücret 85,70 HKD. Ortalama yerine kullanılmadı.",
    "2025 · Median hourly wage HKD 85.70. Not a mean.",
    "https://www.censtatd.gov.hk/en/wbr.html?ecode=B10500142025AN25",
  ],
  TWN: [
    "Aralık 2025 · Sanayi ve hizmetlerde toplam aylık kazanç 62.492 TWD.",
    "December 2025 · Monthly total earnings in industry and services TWD 62,492.",
    "https://eng.stat.gov.tw/News_Content.aspx?n=2322&s=235868",
  ],
  CHN: [
    "2025 · Kentlerde yıllık ortalama özel birimlerde 71.590 CNY, diğer birimlerde 129.441 CNY.",
    "2025 · Annual earnings in urban private and non-private units: CNY 71,590 and 129,441 respectively.",
    "https://www.stats.gov.cn/english/PressRelease/202605/t20260518_1963740.html",
  ],
  BMU: [
    "2025 · Medyan yıllık brüt gelir 72.858 BMD.",
    "2025 · Median gross annual income BMD 72,858.",
    "https://www.gov.bm/news/bermuda-job-market-employment-briefs-2026",
  ],
  KAZ: [
    "2026 · Saatlik 2.508 KZT. Yıl tamamlanmadığı için hesap 2025 verisini kullanıyor.",
    "2026 · KZT 2,508 per hour. The last complete year is 2025.",
    "https://stat.gov.kz/upload/iblock/bb7/mjqe6u8rskkhn2wip6g6ti7ymtumw9d9/%D0%92-14-11-%D0%93%20%282026%29.pdf#page=1",
  ],
  NZL: [
    "2026 üçüncü çeyrek · Normal saatlik kazanç 44,86 NZD.",
    "2026 Q3 · Ordinary hourly earnings NZD 44.86.",
    "https://www.stats.govt.nz/news/unemployment-rate-at-5-7-percent-in-the-september-2026-quarter/",
  ],
  JPN: [
    "2025 · Ücret araştırması aylık nakit kazançları ayrı yayımlar.",
    "2025 · Monthly Labour Survey, cash earnings.",
    "https://www.mhlw.go.jp/toukei/itiran/roudou/monthly/r07/25cr/dl/pdf25cr.pdf",
  ],
};
export function rateFor(id, y, wb) {
  if (id === "AIA")
    return [
      2.7,
      "ECCB · XCD",
      "https://cdn.eccb-centralbank.org/documents/publications/2022-03-17-01-42-03-ECCBStategicPlan2017P2.pdf#page=22",
    ];
  if (["GUM", "VIR", "USA"].includes(id)) return [1, "USD", ""];
  if (id === "PSE" && y === 2025)
    return [
      3.45,
      "PCBS",
      "https://www.pcbs.gov.ps/media/4mda3x2q/cpi2025e.pdf#page=2",
    ];
  if (id === "TZA" && y === 2025)
    return [
      2537.6,
      "Bank of Tanzania · 3.8",
      "https://www.bot.go.tz/Publications/Regular/Monthly%20Economic%20Review/en/2026111911595876.pdf#page=20",
    ];
  if (id === "WLF" && y === 2019)
    return [
      (wb.get("FRA2019") * 1000) / 8.38,
      "EUR × 1000 / 8,38 · IEOM",
      "https://www.ieom.fr/IMG/pdf/241191_ieom_ra_23_bd_web_pap.pdf#page=21",
    ];
  if (id === "TKL" && y === 2016)
    return [
      wb.get("NZL2016"),
      "NZD · World Bank",
      "https://data.worldbank.org/indicator/PA.NUS.FCRF?locations=NZ",
    ];
  return [wb.get(id + y) || null, "World Bank", ""];
}
const months = parse(fs.readFileSync("data/raw/monthly-usd.csv"), {
  columns: true,
  skip_empty_lines: true,
}).filter(
  (m) =>
    m.sex === "SEX_T" &&
    m.classif1 === "CUR_TYPE_USD" &&
    m.obs_value > 0 &&
    m.time <= 2025,
);
export function info(id, sources) {
  const o = offices[id],
    n = notes[id];
  if (id === "BMU" && o) {
    o.name = "Bermuda Department of Statistics";
    o.url = "https://www.gov.bm/employment-statistics";
    o.http = 0;
  }
  if (id === "CMR" && o) {
    o.name = "Institut National de la Statistique du Cameroun";
    o.url = "https://ins-cameroun.cm/";
    o.http = 0;
  }
  const usable =
    o &&
    o.http === 200 &&
    o.title &&
    !["SSD", "SYR", "BDI", "GMB", "GRL", "IMN", "MHL"].includes(id);
  const rows = months
    .filter((m) => m.ref_area === id)
    .sort((a, b) => b.time - a.time);
  const m = rows[0]?.time === rows[1]?.time ? undefined : rows[0];
  return {
    office: o?.name || "",
    office_url: usable ? o.url : "",
    office_http: o?.http ?? null,
    local_note_tr: n?.[0] || "",
    local_note_en: n?.[1] || "",
    local_url: n?.[2] || "",
    monthly_usd: m ? +m.obs_value : null,
    monthly_year: m ? +m.time : null,
    monthly_source: m
      ? m.source + " · " + (sources.get(id + m.source) || "")
      : "",
    monthly_notes: m
      ? [m.note_source, m.note_indicator, m.obs_status].join(" ")
      : "",
  };
}
