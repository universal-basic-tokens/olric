import React, { useState } from "react";
import { ExternalLink } from "lucide-react";
import flags from "../flags.json";
import type { AtlasPayload, CountryRecord, Language } from "../types";
import { UI_TEXT } from "../i18n/translations";
import {
  computeRequiredHours,
  showMetric,
  metricValue,
  formatHoursMinutes,
  formatNumber,
} from "../utils/calc";

interface CountryDetailPanelProps {
  country: CountryRecord | null;
  atlas: AtlasPayload;
  budgetUsd: number;
  children: React.ReactNode;
  switchTo: (mode: string) => void;
  lang: Language;
}

export const CountryDetailPanel: React.FC<CountryDetailPanelProps> = ({
  country,
  atlas,
  budgetUsd,
  lang,
  children,
  switchTo,
}) => {
  const t = UI_TEXT[lang];
  const [personalWageInput, setPersonalWageInput] = useState("");

  if (!country) {
    return (
      <div className="panel-empty">
        <p>{t.noCountrySelected}</p>
      </div>
    );
  }

  const c = country,
    gdp = c.mode === "gdp",
    monthly = c.mode === "monthly",
    daily = c.mode === "ecb";
  const value = metricValue(c, budgetUsd),
    minutes = Math.round((value || 0) * 60);
  const flag =
    flags.includes(c.iso3) &&
    ((window as any).flagData?.[c.iso3] ||
      import.meta.env.BASE_URL + "flags/" + c.iso3 + ".svg");
  const fmt = (n?: number | null, d = 2) => formatNumber(n ?? null, lang, d);
  const personal = computeRequiredHours(
    budgetUsd,
    c.ecb_rate_lcu_per_usd || 1,
    Number(personalWageInput.replace(",", ".")),
  );
  const group = new Intl.DisplayNames(lang, { type: "region" }).of(
    (
      {
        World: "001",
        Europe: "150",
        Asia: "142",
        Africa: "002",
        Americas: "019",
        Oceania: "009",
      } as Record<string, string>
    )[c.benchmark || "World"] || "001",
  );
  const share = (n?: number) =>
    n
      ? new Intl.NumberFormat(lang, {
          style: "percent",
          maximumSignificantDigits: 3,
        }).format((budgetUsd * 12) / n)
      : "—";
  const reference = (i: number) =>
    new Intl.NumberFormat(lang, {
      style: "percent",
      maximumSignificantDigits: 3,
    }).format(budgetUsd * (c.share_quartiles?.[i] || 0));
  const context = (
    <div className="benchmark">
      <b>
        {t.bench} · {group} (n = {c.bench_n})
      </b>
      <p>
        {t.gdp} · {t.range}
      </p>
      <strong>
        {reference(1)}　 {reference(0)} – {reference(2)}
      </strong>
      <p>{t.rule}</p>
    </div>
  );
  const link = (url?: string, label?: string) =>
    url ? (
      <a href={url} target="_blank" rel="noreferrer">
        {label} <ExternalLink size={12} />
      </a>
    ) : (
      label
    );
  return (
    <div className="detail-panel">
      <h2 className="country-title">
        {flag && <img src={flag} alt="" />}
        <span>
          {c[
            ("name_" + lang) as "name_tr" | "name_en" | "name_de" | "name_es"
          ] || c.name_en}
        </span>
        <small className="geo-code">{c.iso3}</small>
      </h2>
      <div className="metric" aria-live="polite">
        <p>
          {gdp || monthly ? (
            <>
              {gdp ? t.gdp : t.monthly} · {fmt(budgetUsd)} USD
              {gdp ? " × 12" : ""}
            </>
          ) : (
            {
              tr: `${fmt(budgetUsd)} USD’lik yapay zekâ bütçesi için gereken süre`,
              en: `Work time for a ${fmt(budgetUsd)} USD AI budget`,
              de: `Arbeitszeit für ein KI-Budget von ${fmt(budgetUsd)} USD`,
              es: `Tiempo de trabajo para un presupuesto de IA de ${fmt(budgetUsd)} USD`,
            }[lang]
          )}
        </p>
        {value !== null ? (
          <>
            <div
              className="duration"
              style={
                minutes > 59999 || value < 1 / 60
                  ? { fontSize: 30, flexWrap: "wrap" }
                  : undefined
              }
            >
              {gdp || monthly || value < 1 / 60 ? (
                showMetric(c, value, lang)
              ) : (
                <>
                  {minutes >= 60 && (
                    <>
                      {Math.floor(minutes / 60)}
                      <small>{t.hour}</small>
                    </>
                  )}
                  {minutes % 60 > 0 && (
                    <>
                      {minutes % 60}
                      <small>{t.minute}</small>
                    </>
                  )}
                </>
              )}
            </div>
            {!monthly && !gdp && value > 0 && (
              <div className="day-scale">
                <div aria-hidden="true">
                  {Array.from({ length: 40 }, (_, i) => (
                    <i
                      key={i}
                      style={{
                        opacity:
                          0.18 + 0.82 * Math.min(1, Math.max(0, value * 5 - i)),
                      }}
                    />
                  ))}
                </div>
                <span>
                  {
                    {
                      tr: "8 saatlik iş günü",
                      en: "8-hour workday",
                      es: "Jornada de 8 horas",
                      de: "8-Stunden-Arbeitstag",
                    }[lang]
                  }
                </span>
                <b>
                  {new Intl.NumberFormat(lang, {
                    style: "percent",
                    maximumSignificantDigits: 3,
                  }).format(value / 8)}
                </b>
              </div>
            )}
            <p>
              {c.wage_year} ·{" "}
              {gdp
                ? fmt(c.gdp_usd) + " USD"
                : monthly
                  ? fmt(c.monthly_usd) + " USD"
                  : daily
                    ? "ECB " + c.ecb_date
                    : t.avg}
              {c.wage_year && c.wage_year < 2023 ? " · " + t.old : ""}
              {!monthly && !gdp && c.period_en
                ? " · " + (lang === "tr" ? c.period_tr : c.period_en)
                : ""}
            </p>
          </>
        ) : (
          <>
            <p className="missing">
              {lang === "tr"
                ? c.missing_reason_tr
                : lang === "en"
                  ? c.missing_reason_en
                  : t.statusLabels[c.status]}
            </p>
            {!monthly && c.monthly_usd && (
              <button className="jump" onClick={() => switchTo("monthly")}>
                {t.monthly} · {fmt((100 * budgetUsd) / c.monthly_usd)}% →
              </button>
            )}
            {!gdp && c.gdp_usd && (
              <button className="jump" onClick={() => switchTo("gdp")}>
                {t.gdp} · {share(c.gdp_usd)} →
              </button>
            )}
            {c.aux_usd && (
              <div className="benchmark">
                <b>{c.weekly_aud ? t.weekly : t.gnp}</b>
                <p>
                  {c.weekly_aud
                    ? "2021 · " +
                      fmt(c.weekly_aud) +
                      " AUD × 52 ÷ " +
                      fmt(1.3312242595708, 6)
                    : "2020 · 10 055 USD"}
                </p>
                {t.annualShare} · <strong>{share(c.aux_usd)}</strong>
                <p>
                  {link(
                    c.review_url,
                    c.weekly_aud ? "ABS · Census" : "KKTC · İstatistik Kurumu",
                  )}
                </p>
              </div>
            )}
            {!c.gdp_usd && !c.monthly_usd && !c.aux_usd && context}
            {c.review_url && !c.aux_usd && (
              <p>{link(c.review_url, t.review)}</p>
            )}
            {gdp && !c.gdp_usd && (c.monthly_usd || c.aux_usd) && context}
          </>
        )}
        {gdp && <p className="fine">{t.macro}</p>}
      </div>
      {children}
      <div className="details">
        {!monthly && !gdp && c.wage_lcu && (
          <div className="setting">
            {t.gross}
            <b>
              {fmt(c.wage_lcu)} {c.currency}
            </b>
          </div>
        )}
        <details>
          <summary>{t.calc}</summary>
          {gdp ? (
            <>
              {c.gdp_usd && (
                <>
                  <p>
                    {link(c.gdp_url, c.gdp_source)} · {c.gdp_year}
                  </p>
                  {c.gdp_unit !== "USD" && (
                    <p>
                      {fmt(c.gdp_original)} {c.gdp_unit} ÷ {fmt(c.gdp_rate, 6)}{" "}
                      ·{" "}
                      {link(
                        "https://data.worldbank.org/indicator/PA.NUS.FCRF",
                        "World Bank",
                      )}
                    </p>
                  )}
                  <p>
                    {fmt(budgetUsd)} × 12 ÷ {fmt(c.gdp_usd)} × 100 ={" "}
                    {share(c.gdp_usd)}
                  </p>
                  {context}
                </>
              )}
            </>
          ) : monthly ? (
            <>
              <p>{t.monthlyFormula}</p>
              <p>{c.monthly_source}</p>
              {link(
                "https://ilostat.ilo.org/data/",
                "ILOSTAT · EAR_EMTA_SEX_CUR_NB_A",
              )}
            </>
          ) : (
            <>
              <p>{t.formula}</p>
              {value !== null && (
                <div className="step-math">
                  {fmt(budgetUsd)} × {fmt(c.ecb_rate_lcu_per_usd, 5)} ÷{" "}
                  {fmt(c.wage_lcu, 4)} = {formatHoursMinutes(value, lang)}
                </div>
              )}
              <p>
                {c.survey} · {c.wage_indicator} {c.wage_source_code}{" "}
                {c.wage_obs_status}
              </p>
              <div className="source-links">
                {link(
                  c.wage_url || "https://ilostat.ilo.org/data/",
                  c.wage_url ? t.extra : "ILOSTAT",
                )}
                {link(
                  c.fx_url || atlas.sources.ecb_url,
                  (c.fx_name || "FX") + " · " + (c.ecb_date || ""),
                )}
              </div>
            </>
          )}
          {c.local_url && (
            <p>
              {link(
                c.local_url,
                lang === "tr"
                  ? c.local_note_tr
                  : lang === "en"
                    ? c.local_note_en
                    : t.extra,
              )}
            </p>
          )}
          {c.office && <p>{link(c.office_url, c.office)}</p>}
          {c.candidates && (
            <details>
              <summary>{t.surveys}</summary>
              {c.candidates.split(" | ").map((k) => (
                <p key={k}>{k}</p>
              ))}
            </details>
          )}
        </details>
        <details>
          <summary>{t.own}</summary>
          <p>{t.personal}</p>
          <div className="personal-input-row">
            <input
              aria-label={t.gross}
              type="number"
              min="0"
              step="any"
              value={personalWageInput}
              onChange={(e) => setPersonalWageInput(e.target.value)}
              placeholder={
                (c.ecb_rate_lcu_per_usd ? c.currency : "USD") + " / " + t.hour
              }
            />
            <div className="personal-output">
              {formatHoursMinutes(personal, lang)}
            </div>
          </div>
        </details>
      </div>
      <p className="fine">{t.note}</p>
    </div>
  );
};
