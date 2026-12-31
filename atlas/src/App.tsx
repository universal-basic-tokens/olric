import { PlanetPanel } from "./components/PlanetPanel";
import type { Target } from "./components/Space";
import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ChevronsUpDown,
  SlidersHorizontal,
  Wallet,
  Search,
  ArrowLeftRight,
  Plus,
  ChevronDown,
  Info,
} from "lucide-react";
import type { AtlasPayload, CountryRecord, Language } from "./types";
import { UI_TEXT } from "./i18n/translations";
import { GlobeMap } from "./components/GlobeMap";
import { CountryDetailPanel } from "./components/CountryDetailPanel";
import { CountryListPanel } from "./components/CountryListPanel";
import { ComparePanel } from "./components/ComparePanel";
import { CoverageModal } from "./components/CoverageModal";

const loadFile = (url: string) =>
  (window as any).atlasFiles
    ? Promise.resolve(
        new Response(JSON.stringify((window as any).atlasFiles[url])),
      )
    : fetch(import.meta.env.BASE_URL + url.slice(1), {
        signal: AbortSignal.timeout(15000),
      });
type SidebarTab = "detail" | "list" | "compare";

function initialLanguage(): Language {
  const supported = ["tr", "en", "de", "es"];
  let saved = "";
  try {
    saved = localStorage.getItem("olric.help.language") || "";
  } catch {}
  return ([saved, ...navigator.languages, navigator.language]
    .map((l) => l.toLowerCase().split("-")[0])
    .find((l) => supported.includes(l)) || "en") as Language;
}
const cache = new Map<string, Promise<any>>();
async function loadWithRetry(url: string) {
  for (let attempt = 0; ; attempt++) {
    try {
      const response = await loadFile(url);
      if (!response.ok) throw Error("HTTP " + response.status);
      const body = await response.json();
      if (
        !Array.isArray(
          url.endsWith(".geojson") ? body.features : body.countries,
        )
      )
        throw Error("Invalid data");
      return body;
    } catch (error) {
      if (attempt >= 2) throw error;
      await new Promise((resolve) => setTimeout(resolve, 400 * 2 ** attempt));
    }
  }
}
function dataFile(url: string) {
  if (!cache.has(url))
    cache.set(
      url,
      loadWithRetry(url).catch((e) => {
        cache.delete(url);
        throw e;
      }),
    );
  return cache.get(url)!;
}
const PRESET_BUDGETS = [5, 20, 100];

export const App: React.FC = () => {
  const [lang, setLang] = useState<Language>(initialLanguage);
  const [attempt, retry] = useState(0);
  const again = {
    tr: "Tekrar dene",
    en: "Retry",
    de: "Erneut versuchen",
    es: "Reintentar",
  }[lang];
  const [series, setSeries] = useState("annual");
  const [atlas, setAtlas] = useState<AtlasPayload | null>(null);
  const [geoData, setGeoData] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  const [selectedIso3, setSelectedIso3] = useState<string | null>("TUR");
  const [compareIso3s, setCompareIso3s] = useState<string[]>([]);
  const [planet, labelPlanet] = useState<Target | null>(null);
  const [activeTab, setActiveTab] = useState<SidebarTab>("detail");

  const [budgetUsd, setBudgetUsd] = useState<number>(20);

  const [customBudgetStr, setCustomBudgetStr] = useState<string>("20");
  const [showAuditModal, setShowAuditModal] = useState<boolean>(false);

  const t = UI_TEXT[lang];

  const [picking, pick] = useState(false);
  const [custom, showCustom] = useState(false);
  const go = (tab: SidebarTab) => {
    setActiveTab(tab);
    const side = document.querySelector(".sidebar");
    side?.scrollTo(0, 0);
    if (
      side &&
      window.matchMedia("(max-width:800px)").matches &&
      side.getBoundingClientRect().top < 0
    )
      requestAnimationFrame(() => side.scrollIntoView({ block: "start" }));
  };
  const [focusId, refocus] = useState(0);
  const choose = (id: string) => {
    if (!picking) refocus((n) => n + 1);
    if (picking) {
      setCompareIso3s((prev) => Array.from(new Set([...prev, id])).slice(0, 3));
      pick(false);
      go("compare");
      return;
    }
    handleSelectCountry(id);
    go("detail");
  };
  useEffect(() => {
    const close = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !showAuditModal) {
        setActiveTab(picking ? "compare" : "detail");
        pick(false);
      }
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [picking, showAuditModal]);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = "olric.app · " + t.appTitle;
  }, [lang, t.appTitle]);

  useEffect(() => {
    let cancelled = false;
    setError(null);
    Promise.all([
      dataFile("/data/" + series + ".json"),
      dataFile("/data/countries-50m.geojson"),
    ])
      .then(([atlasJson, geoJson]) => {
        if (cancelled) return;
        setAtlas(atlasJson as AtlasPayload);
        setGeoData(geoJson);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : "Unknown error");
      });
    return () => {
      cancelled = true;
    };
  }, [series, attempt]);

  const countriesByIso = useMemo(() => {
    const map = new Map<string, CountryRecord>();
    if (atlas) {
      for (const c of atlas.countries) {
        map.set(c.iso3, {
          ...c,
          name_en:
            lang === "de"
              ? c.name_de || c.name_en
              : lang === "es"
                ? c.name_es || c.name_en
                : c.name_en,
        });
      }
    }
    return map;
  }, [atlas, lang]);

  const selectedCountry = selectedIso3
    ? (countriesByIso.get(selectedIso3) ?? null)
    : null;

  const compareCountries = useMemo(
    () =>
      compareIso3s
        .map((iso) => countriesByIso.get(iso))
        .filter((c): c is CountryRecord => Boolean(c)),
    [compareIso3s, countriesByIso],
  );

  const handleSelectCountry = (iso3: string) => {
    setSelectedIso3(iso3);
    setActiveTab("detail");
  };

  const handleToggleCompare = (iso3: string) => {
    setCompareIso3s((prev) => {
      if (prev.includes(iso3)) return prev.filter((x) => x !== iso3);
      if (prev.length >= 3) return prev;
      return [...prev, iso3];
    });
  };

  const handlePresetBudget = (val: number) => {
    setBudgetUsd(val);
    setCustomBudgetStr(String(val));
  };

  const handleCustomBudgetChange = (raw: string) => {
    setCustomBudgetStr(raw);
    const num = Number(raw.replace(",", "."));
    if (Number.isFinite(num) && num >= 0.01 && num <= 100000) {
      setBudgetUsd(num);
    }
  };

  if (error && !atlas) {
    return (
      <div className="loading-screen" role="alert">
        <p>{t.errorLoading}</p>
        <button className="recover" onClick={() => retry((n) => n + 1)}>
          {again}
        </button>
      </div>
    );
  }

  if (!atlas || !geoData) {
    return (
      <div className="loading-screen" aria-live="polite">
        <p>{t.loading}</p>
      </div>
    );
  }

  const compare = () => {
    const next = Array.from(new Set([selectedIso3!, ...compareIso3s])).slice(
      0,
      3,
    );
    setCompareIso3s(next);
    pick(next.length < 2);
    go(next.length < 2 ? "list" : "compare");
  };
  return (
    <main className="workspace">
      <GlobeMap
        planet={planet}
        labelPlanet={labelPlanet}
        focusId={focusId}
        busy={activeTab !== "detail" || showAuditModal}
        changeLanguage={(l) => {
          setLang(l);
          try {
            localStorage.setItem("olric.help.language", l);
          } catch {}
        }}
        geoData={geoData}
        countriesByIso={countriesByIso}
        selectedIso3={selectedIso3}
        compareIso3s={compareIso3s}
        budgetUsd={budgetUsd}
        lang={lang}
        onSelectCountry={choose}
      />

      {planet ? (
        <PlanetPanel
          id={planet.id}
          lang={lang}
          back={() => {
            labelPlanet(null);
            setActiveTab("detail");
            pick(false);
            refocus((n) => n + 1);
            window.scrollTo(0, 0);
          }}
        />
      ) : (
        <aside className="sidebar" aria-label={t.tabDetail}>
          {error && (
            <div className="load-warning" role="alert">
              {t.errorLoading}
              <button className="recover" onClick={() => retry((n) => n + 1)}>
                {again}
              </button>
            </div>
          )}
          {activeTab === "detail" ? (
            <>
              <div className="tools">
                <button className="searchTrigger" onClick={() => go("list")}>
                  <Search size={18} />
                  {t.search}
                  <ChevronsUpDown size={16} />
                </button>
              </div>
              <CountryDetailPanel
                key={selectedIso3 + atlas.mode}
                switchTo={setSeries}
                country={selectedCountry}
                atlas={atlas}
                budgetUsd={budgetUsd}
                lang={lang}
              >
                <div className="settings">
                  <div className="setting">
                    <span className="field-title">
                      <Wallet size={15} />
                      {t.budgetLabel}
                    </span>
                    <div className="segments">
                      {PRESET_BUDGETS.map((n) => (
                        <button
                          key={n}
                          aria-pressed={!custom && budgetUsd === n}
                          onClick={() => {
                            showCustom(false);
                            handlePresetBudget(n);
                          }}
                        >
                          ${n}
                        </button>
                      ))}
                      <button
                        aria-pressed={custom}
                        onClick={() => showCustom(true)}
                      >
                        {t.customBudget}
                      </button>
                    </div>
                  </div>
                  {custom && (
                    <label className="setting">
                      USD
                      <input
                        autoFocus
                        type="number"
                        min=".01"
                        max="100000"
                        step="any"
                        value={customBudgetStr}
                        onChange={(e) =>
                          handleCustomBudgetChange(e.target.value)
                        }
                        onBlur={() => {
                          if (Number(customBudgetStr) !== budgetUsd)
                            setCustomBudgetStr(String(budgetUsd));
                        }}
                      />
                    </label>
                  )}
                  <label className="setting">
                    <span className="field-title">
                      <SlidersHorizontal size={15} />
                      {t.measure}
                    </span>
                    <span className="period">
                      {" "}
                      <select
                        value={atlas.mode}
                        aria-label={t.measure}
                        onChange={(e) => setSeries(e.target.value)}
                      >
                        <option value="annual">{t.latest}</option>
                        {["2025", "2024", "2023", "2022"].map((y) => (
                          <option key={y}>{y}</option>
                        ))}
                        <option value="monthly">{t.monthly}</option>
                        <option value="gdp">{t.gdp}</option>
                        <option value="ecb">{t.ecb}</option>
                      </select>
                      <ChevronDown size={15} />
                    </span>
                  </label>
                </div>
                <button className="primary" onClick={compare}>
                  <ArrowLeftRight size={17} />
                  {t.compare}
                </button>
              </CountryDetailPanel>
              <footer>
                <button onClick={() => setShowAuditModal(true)}>
                  <Info size={15} />
                  {t.auditModalTitle}
                </button>
              </footer>
            </>
          ) : (
            <>
              <button
                className="back"
                onClick={() => {
                  go(picking ? "compare" : "detail");
                  pick(false);
                }}
              >
                <ArrowLeft size={18} />
                {t.back}
              </button>
              <h2>
                {activeTab === "compare"
                  ? t.tabCompare
                  : picking
                    ? t.add
                    : t.tabList}
              </h2>
              {activeTab === "list" ? (
                <CountryListPanel
                  countries={Array.from(countriesByIso.values()).filter(
                    (c) => !picking || !compareIso3s.includes(c.iso3),
                  )}
                  counts={atlas.counts}
                  selectedIso3={selectedIso3}
                  lang={lang}
                  budgetUsd={budgetUsd}
                  onSelectCountry={choose}
                />
              ) : (
                <>
                  <ComparePanel
                    countries={compareCountries}
                    budgetUsd={budgetUsd}
                    lang={lang}
                    onSelectCountry={choose}
                    onRemoveCompare={handleToggleCompare}
                  />
                  {compareIso3s.length < 3 && (
                    <button
                      className="primary"
                      onClick={() => {
                        pick(true);
                        go("list");
                      }}
                    >
                      <Plus size={18} />
                      {t.add}
                    </button>
                  )}
                </>
              )}
            </>
          )}
        </aside>
      )}
      {showAuditModal && (
        <CoverageModal
          atlas={atlas}
          lang={lang}
          onClose={() => setShowAuditModal(false)}
        />
      )}
    </main>
  );
};
