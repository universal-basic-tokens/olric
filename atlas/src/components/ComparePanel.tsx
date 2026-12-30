import { metricValue, showMetric } from "../utils/calc";
import React from "react";
import { AlertTriangle, Trash2 } from "lucide-react";
import type { CountryRecord, Language } from "../types";
import { UI_TEXT } from "../i18n/translations";
import {
  canCompareRatio,
  computeRequiredHours,
  formatNumber,
  getCountryFillColor,
} from "../utils/calc";

interface ComparePanelProps {
  countries: CountryRecord[];
  budgetUsd: number;
  lang: Language;
  onSelectCountry: (iso3: string) => void;
  onRemoveCompare: (iso3: string) => void;
}

export const ComparePanel: React.FC<ComparePanelProps> = ({
  countries,
  budgetUsd,
  lang,
  onSelectCountry,
  onRemoveCompare,
}) => {
  const t = UI_TEXT[lang];

  if (countries.length === 0) {
    return (
      <div className="panel-empty">
        <p>{t.compareEmpty}</p>
      </div>
    );
  }

  const hoursList = countries.map((c) => metricValue(c, budgetUsd));
  const maxHours = Math.max(
    1,
    ...hoursList.filter((h): h is number => h !== null),
  );

  // Check pairwise ratio compatibility
  const computableCountries = countries.filter(
    (c) => c.status === "computable",
  );
  const allSameYear =
    computableCountries.length >= 2 &&
    computableCountries.length === countries.length &&
    computableCountries.every(
      (c) =>
        c.survey?.split(" - ")[0] ===
          computableCountries[0].survey?.split(" - ")[0] &&
        canCompareRatio(computableCountries[0], c),
    );

  return (
    <div className="compare-panel">
      <div className="compare-header-note">
        {t.budgetLabel}: <strong>{budgetUsd} USD</strong>
      </div>

      <div className="compare-cards">
        {countries.map((c, idx) => {
          const hrs = hoursList[idx];
          const pct = hrs !== null ? Math.min(100, (hrs / maxHours) * 100) : 0;
          return (
            <div key={c.iso3} className="compare-card">
              <div className="compare-card-top">
                <button
                  type="button"
                  className="compare-country-link"
                  onClick={() => onSelectCountry(c.iso3)}
                >
                  <strong>{lang === "tr" ? c.name_tr : c.name_en}</strong>
                  <span className="iso-pill">{c.iso3}</span>
                </button>
                <button
                  type="button"
                  className="icon-btn-sm"
                  onClick={() => onRemoveCompare(c.iso3)}
                  aria-label={`${t.removeFromCompare}: ${lang === "tr" ? c.name_tr : c.name_en}`}
                >
                  <Trash2 size={14} />
                </button>
              </div>

              {hrs !== null ? (
                <>
                  <div className="compare-hours mono-num">
                    {showMetric(c, hrs, lang)}
                  </div>
                  <div className="compare-bar-track" aria-hidden="true">
                    <div
                      className="compare-bar-fill"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: getCountryFillColor(c, budgetUsd),
                      }}
                    />
                  </div>
                  {c.mode === "gdp" ? (
                    <p className="fine">
                      {t.gdp} · {c.gdp_year}
                    </p>
                  ) : c.mode === "monthly" ? (
                    <p className="fine">
                      {c.monthly_year} · {c.monthly_usd} USD
                    </p>
                  ) : (
                    <div className="compare-meta mono-num">
                      <span>
                        {formatNumber(c.wage_lcu, lang, 2)} {c.currency}/
                        {t.hour} ({c.wage_year})
                      </span>
                      <span>
                        1 USD = {formatNumber(c.ecb_rate_lcu_per_usd, lang, 3)}{" "}
                        {c.currency}
                      </span>
                      {c.wage_url && (
                        <span>{lang === "tr" ? c.period_tr : c.period_en}</span>
                      )}
                    </div>
                  )}
                </>
              ) : (
                <div className="compare-missing">
                  {t.statusLabels[c.status]}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Ratio section: strictly hidden when years are incompatible */}
      {computableCountries.length >= 2 && countries[0].mode !== "monthly" && (
        <div className="compare-ratio-box">
          {allSameYear ? (
            (() => {
              const sorted = [...computableCountries].sort(
                (a, b) => (a.hours_20usd ?? 0) - (b.hours_20usd ?? 0),
              );
              const fastest = sorted[0];
              const slowest = sorted[sorted.length - 1];
              const hFast = computeRequiredHours(
                budgetUsd,
                fastest.ecb_rate_lcu_per_usd,
                fastest.wage_lcu,
              );
              const hSlow = computeRequiredHours(
                budgetUsd,
                slowest.ecb_rate_lcu_per_usd,
                slowest.wage_lcu,
              );
              const ratio = hFast && hSlow ? hSlow / hFast : null;
              return ratio ? (
                <div>
                  <strong>{t.compareRatioLabel}:</strong>{" "}
                  <span className="mono-num">
                    {lang === "tr" ? slowest.name_tr : slowest.name_en} /{" "}
                    {lang === "tr" ? fastest.name_tr : fastest.name_en} ={" "}
                    <strong>{formatNumber(ratio, lang, 2)}×</strong>
                  </span>
                </div>
              ) : null;
            })()
          ) : (
            <div className="ratio-hidden-warning">
              <AlertTriangle size={15} aria-hidden="true" />
              <span>{t.ratio}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
