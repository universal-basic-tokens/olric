export type Language = "tr" | "en" | "de" | "es";

export type CoverageStatus =
  | "computable"
  | "outdated_wage"
  | "missing_ecb"
  | "missing_ilostat"
  | "no_data";

export interface CountryRecord {
  mode?: string;
  review_url?: string;
  weekly_aud?: number;
  aux_usd?: number;
  name_de?: string;
  name_es?: string;
  gdp_usd?: number | null;
  gdp_year?: number;
  gdp_source?: string;
  gdp_url?: string;
  gdp_original?: number;
  gdp_unit?: string;
  gdp_rate?: number;
  share_quartiles?: number[];
  benchmark?: string;
  bench_n?: number;
  q1?: number;
  median?: number;
  q3?: number;
  monthly_usd?: number | null;
  monthly_year?: number | null;
  monthly_source?: string;
  office?: string;
  office_url?: string;
  office_http?: number;
  local_url?: string;
  local_note_tr?: string;
  local_note_en?: string;
  wage_url?: string;
  period_tr?: string;
  period_en?: string;
  fx_name?: string;
  fx_url?: string;
  candidates?: string;
  survey?: string;
  geometry?: boolean;
  iso3: string;
  name_tr: string;
  name_en: string;
  continent: string;
  center: [number, number];
  status: CoverageStatus;
  currency: string | null;
  ecb_rate_lcu_per_usd: number | null;
  ecb_date: string | null;
  wage_lcu: number | null;
  wage_year: number | null;
  wage_indicator: string | null;
  wage_source_code: string | null;
  wage_obs_status: string | null;
  hours_20usd: number | null;
  missing_reason_tr: string;
  missing_reason_en: string;
}

export interface AtlasCounts {
  total: number;
  computable: number;
  outdated_wage: number;
  missing_ecb: number;
  missing_ilostat: number;
  no_data: number;
}

export interface AtlasPayload {
  mode: string;
  schema_version: string;
  generated_at: string;
  reference_budget_default_usd: number;
  last_completed_year: number;
  min_fresh_year: number;
  ecb_date: string;
  ecb_usd_per_eur: number;
  sources: {
    ilostat_url: string;
    ecb_url: string;
    natural_earth_url: string;
  };
  counts: AtlasCounts;
  countries: CountryRecord[];
}

export type MapProjectionMode = "globe" | "flat";
