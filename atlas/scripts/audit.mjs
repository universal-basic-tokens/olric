import fs from "node:fs";
const read = (f) => JSON.parse(fs.readFileSync(f, "utf8"));
const annual = read("public/data/annual.json").countries;
const leads = read("data/publication-leads.json");
const audit = annual.map((c) => {
  const k = c.iso3;
  const urls = Array.from(
    new Set((leads[k]?.hits || []).map((h) => h.url)),
  ).filter(
    (url) =>
      !["SSD", "SYR", "GMB", "BDI"].includes(k) && /^https:\/\//.test(url),
  );
  const result =
    c.status === "computable"
      ? c.wage_url
        ? "Ek saatlik seri"
        : "ILOSTAT saatlik"
      : c.monthly_usd
        ? "Yalnız aylık pay"
        : c.local_url
          ? "Farklı ölçü"
          : "Hesap yok";
  const reason =
    c.status === "computable"
      ? c.period_tr || "Ücret ve kur eşleşti"
      : c.missing_reason_tr;
  const step = c.wage_url
    ? "Anket kapsamını ikinci inceleyici doğrulasın"
    : c.status === "computable"
      ? c.wage_year < 2023
        ? "Daha yeni ücret yılı ara"
        : "Bağımsız yeniden hesaplama"
      : c.wage_year
        ? "Döviz birimini ve kur rejimini kontrol et"
        : c.monthly_usd
          ? "Aynı anketin saatlik ücret tablosunu ara"
          : !c.office
            ? "Ayrı istatistik alanı ve çalışan kapsamı doğrulanmalı"
            : "Ulusal araştırma veya ücret cetveli gerekli";
  return [
    k,
    c.name_tr,
    result,
    c.wage_year,
    c.wage_lcu,
    c.currency,
    c.hours_20usd,
    c.monthly_year,
    c.monthly_usd,
    c.office,
    c.office_url,
    c.office_http,
    c.wage_source_code,
    c.wage_url ||
      (c.wage_year
        ? "https://rplumber.ilo.org/data/indicator/?id=EAR_EHRA_SEX_CUR_NB_A&sex=SEX_T&classif1=CUR_TYPE_LCU&timefrom=2015&format=.csv"
        : ""),
    c.fx_name,
    c.fx_url,
    c.local_note_tr,
    c.local_url,
    reason,
    step,
    urls.join(" | "),
  ];
});
const header =
  "iso3,alan,sonuc,saatlik_yil,saatlik_kazanc,birim,saat_20usd,aylik_yil,aylik_usd,kurum,kurum_baglantisi,http,kaynak_kodu,ucret_kaynagi,kur_kaynagi,kur_baglantisi,ek_bilgi,ek_baglanti,aciklama,sonraki_kontrol,teyit_edilmemis_arama_sonuclari";
const csv =
  "\ufeff" +
  header +
  "\r\n" +
  audit
    .map((r) =>
      r.map((v) => '"' + String(v ?? "").replaceAll('"', '""') + '"').join(","),
    )
    .join("\r\n");
fs.writeFileSync("data/ulke-arastirmasi.csv", csv);
console.log(
  "Audit",
  audit.length,
  "records,",
  audit.filter((r) => r[20]).length,
  "with candidate publications",
);
