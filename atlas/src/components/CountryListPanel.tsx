import flags from "../flags.json";
import { hasAlternative, metricValue, showMetric } from "../utils/calc";
import React, { useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import type {
  AtlasCounts,
  CountryRecord,
  CoverageStatus,
  Language,
} from "../types";
import { UI_TEXT } from "../i18n/translations";

interface CountryListPanelProps {
  countries: CountryRecord[];
  counts: AtlasCounts;
  selectedIso3: string | null;
  budgetUsd: number;
  lang: Language;
  onSelectCountry: (iso3: string) => void;
}

type FilterOption = "all" | CoverageStatus;

export const CountryListPanel: React.FC<CountryListPanelProps> = ({
  countries,
  counts,
  selectedIso3,
  budgetUsd,
  lang,
  onSelectCountry,
}) => {
  const t = UI_TEXT[lang];
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<FilterOption>("all");

  const title = (c: CountryRecord) =>
    c[("name_" + lang) as "name_tr" | "name_en" | "name_de" | "name_es"] ||
    c.name_en;
  const filtered = useMemo(() => {
    const normalize = (v: string) =>
      v
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replaceAll("ı", "i");
    const q = normalize(query.trim());
    return countries
      .filter((c) => {
        if (filter !== "all" && c.status !== filter) return false;
        if (!q) return true;
        return (
          normalize(c.name_es || "").includes(q) ||
          normalize(c.name_de || "").includes(q) ||
          normalize(c.name_tr).includes(q) ||
          normalize(c.name_en).includes(q) ||
          c.iso3.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (a.iso3.toLowerCase() === q) return -1;
        if (b.iso3.toLowerCase() === q) return 1;
        if (a.status === "computable" && b.status !== "computable") return -1;
        if (a.status !== "computable" && b.status === "computable") return 1;

        const nameA = title(a),
          nameB = title(b);
        return nameA.localeCompare(nameB, lang);
      });
  }, [countries, query, filter, lang]);

  const filterChips: { key: FilterOption; label: string; count: number }[] = [
    { key: "all", label: t.allCountries, count: counts.total },
    {
      key: "computable",
      label: t.statusLabels.computable,
      count: counts.computable,
    },
    {
      key: "outdated_wage",
      label: t.statusLabels.outdated_wage,
      count: counts.outdated_wage,
    },
    {
      key: "missing_ecb",
      label: t.statusLabels.missing_ecb,
      count: counts.missing_ecb,
    },
    {
      key: "missing_ilostat",
      label: t.statusLabels.missing_ilostat,
      count: counts.missing_ilostat,
    },
    { key: "no_data", label: t.statusLabels.no_data, count: counts.no_data },
  ];

  return (
    <div className="list-panel">
      <div className="search-box">
        <Search size={16} className="search-icon" aria-hidden="true" />
        <label htmlFor="country-search-input" className="sr-only">
          {t.searchPlaceholder}
        </label>
        <input
          autoFocus
          id="country-search-input"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t.searchPlaceholder}
        />
        {query && (
          <button
            type="button"
            className="clear-search-btn"
            onClick={() => setQuery("")}
            aria-label={t.auditClose}
          >
            <X size={14} />
          </button>
        )}
      </div>

      <div className="filter-chips" role="group" aria-label={t.measure}>
        {filterChips
          .filter((f) => f.count > 0)
          .map((chip) => (
            <button
              key={chip.key}
              type="button"
              className={`filter-chip ${filter === chip.key ? "active" : ""}`}
              onClick={() => setFilter(chip.key)}
              aria-pressed={filter === chip.key}
            >
              <span>{chip.label}</span>
              <span className="chip-count mono-num">{chip.count}</span>
            </button>
          ))}
      </div>

      <ul className="country-list" aria-label={t.tabList}>
        {filtered.map((c) => {
          const isSelected = c.iso3 === selectedIso3;
          const hours = metricValue(c, budgetUsd);
          return (
            <li key={c.iso3}>
              <button
                type="button"
                className={`country-row ${isSelected ? "selected" : ""}`}
                onClick={() => onSelectCountry(c.iso3)}
                aria-current={isSelected ? "true" : undefined}
              >
                {flags.includes(c.iso3) ? (
                  <img
                    className="row-flag"
                    loading="lazy"
                    src={
                      (window as any).flagData?.[c.iso3] ||
                      import.meta.env.BASE_URL + "flags/" + c.iso3 + ".svg"
                    }
                    alt=""
                  />
                ) : (
                  <span className="row-flag" />
                )}
                <div className="row-left">
                  <span className="row-name">{title(c)}</span>
                  <span className="row-sub">
                    {c.iso3} · {c.wage_year || "—"} ·{" "}
                    {hasAlternative(c)
                      ? t.alternative
                      : c.wage_url && c.mode !== "monthly"
                        ? t.extra
                        : t.statusLabels[c.status]}
                  </span>
                </div>
                <div className="row-right mono-num">
                  {hours !== null ? (
                    <strong>{showMetric(c, hours, lang)}</strong>
                  ) : (
                    <span className="muted-dash">
                      {hasAlternative(c)
                        ? "↗"
                        : c.mode === "annual" || c.mode === "gdp"
                          ? t.bench
                          : "—"}
                    </span>
                  )}
                </div>
              </button>
            </li>
          );
        })}
      </ul>
      {!filtered.length && <p className="fine">{t.empty}</p>}
    </div>
  );
};
