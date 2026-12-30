import type { CoverageStatus, CountryRecord, Language } from "../types";

/**
 * Computes H = B * R / W.
 * Returns null if any input is missing, zero, negative, or non-finite.
 * Never assigns 0 hours to missing or invalid inputs.
 */
export function computeRequiredHours(
  budgetUsd: number,
  ecbRateLcuPerUsd: number | null,
  wageLcu: number | null,
): number | null {
  if (
    !Number.isFinite(budgetUsd) ||
    budgetUsd <= 0 ||
    ecbRateLcuPerUsd === null ||
    !Number.isFinite(ecbRateLcuPerUsd) ||
    ecbRateLcuPerUsd <= 0 ||
    wageLcu === null ||
    !Number.isFinite(wageLcu) ||
    wageLcu <= 0
  ) {
    return null;
  }
  return (budgetUsd * ecbRateLcuPerUsd) / wageLcu;
}

/**
 * Formats decimal hours by rounding total minutes on screen.
 */
export function formatHoursMinutes(
  hours: number | null,
  lang: Language,
): string {
  if (hours === null || !Number.isFinite(hours) || hours <= 0) {
    return "—";
  }
  if (hours < 1 / 60)
    return {
      tr: "1 dakikadan az",
      en: "Less than 1 min",
      de: "< 1 Min.",
      es: "< 1 min",
    }[lang];
  const totalMinutes = Math.max(1, Math.round(hours * 60));
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;

  if (lang === "tr") {
    if (h === 0) return `${m} dk.`;
    if (m === 0) return `${h} sa.`;
    return `${h} sa. ${m} dk.`;
  }
  if (lang === "de" || lang === "es")
    return [
      h ? h + (lang === "de" ? " Std." : " h") : "",
      m ? m + (lang === "de" ? " Min." : " min") : "",
    ]
      .filter(Boolean)
      .join(" ");
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

export function formatNumber(
  value: number | null,
  lang: Language,
  maximumFractionDigits = 2,
): string {
  if (value === null || !Number.isFinite(value)) return "—";
  return new Intl.NumberFormat(lang, {
    maximumFractionDigits,
  }).format(value);
}

export interface HourBucket {
  id: string;
  min: number;
  max: number;
  color: string;
  labelTr: string;
  labelEn: string;
}

export const HOUR_BUCKETS: HourBucket[] = [
  {
    id: "lt1",
    min: 0,
    max: 1,
    color: "#12637b",
    labelTr: "< 1 sa.",
    labelEn: "< 1h",
  },
  {
    id: "1to3",
    min: 1,
    max: 3,
    color: "#37a59d",
    labelTr: "1–3 sa.",
    labelEn: "1–3h",
  },
  {
    id: "3to6",
    min: 3,
    max: 6,
    color: "#97cfa4",
    labelTr: "3–6 sa.",
    labelEn: "3–6h",
  },
  {
    id: "6to12",
    min: 6,
    max: 12,
    color: "#f6ca69",
    labelTr: "6–12 sa.",
    labelEn: "6–12h",
  },
  {
    id: "12to24",
    min: 12,
    max: 24,
    color: "#ed8654",
    labelTr: "12–24 sa.",
    labelEn: "12–24h",
  },
  {
    id: "24plus",
    min: 24,
    max: Infinity,
    color: "#b9435b",
    labelTr: "24+ sa.",
    labelEn: "24h+",
  },
];

export const STATUS_COLORS: Record<
  Exclude<CoverageStatus, "computable">,
  string
> = {
  outdated_wage: "#b9c5cf",
  missing_ecb: "#b9c5cf",
  missing_ilostat: "#b9c5cf",
  no_data: "#b9c5cf",
};

export const metricValue = (c: CountryRecord, b: number) =>
  c.status !== "computable"
    ? null
    : c.mode === "gdp"
      ? c.gdp_usd
        ? (1200 * b) / c.gdp_usd
        : null
      : c.mode === "monthly"
        ? c.monthly_usd
          ? (100 * b) / c.monthly_usd
          : null
        : computeRequiredHours(b, c.ecb_rate_lcu_per_usd, c.wage_lcu);
export const showMetric = (
  c: CountryRecord,
  n: number | null,
  lang: Language,
) =>
  (c.mode === "monthly" || c.mode === "gdp") && n !== null
    ? new Intl.NumberFormat(lang, {
        style: "percent",
        maximumSignificantDigits: 3,
      }).format(n / 100)
    : formatHoursMinutes(n, lang);
export const alternativeColor = "#8a83b8";
export const hasAlternative = (c: CountryRecord) =>
  c.mode === "annual" &&
  c.status !== "computable" &&
  !!(c.gdp_usd || c.monthly_usd || c.aux_usd);
export function getCountryFillColor(
  country: CountryRecord | undefined,
  budgetUsd: number,
): string {
  if (!country) return STATUS_COLORS.no_data;
  if (hasAlternative(country)) return alternativeColor;
  if (country.status !== "computable") {
    return STATUS_COLORS[country.status];
  }
  const hours = metricValue(country, budgetUsd);
  if (hours === null) return STATUS_COLORS.no_data;
  for (const bucket of HOUR_BUCKETS) {
    if (hours < bucket.max) return bucket.color;
  }
  return HOUR_BUCKETS[HOUR_BUCKETS.length - 1].color;
}

/**
 * Ratio between two countries is only shown when both are computable
 * and share the exact same wage reference year.
 */
export function canCompareRatio(a: CountryRecord, b: CountryRecord): boolean {
  return (
    a.mode !== "gdp" &&
    b.mode !== "gdp" &&
    a.mode !== "monthly" &&
    b.mode !== "monthly" &&
    !a.wage_url &&
    !b.wage_url &&
    a.status === "computable" &&
    b.status === "computable" &&
    a.wage_year !== null &&
    b.wage_year !== null &&
    a.wage_year === b.wage_year
  );
}
