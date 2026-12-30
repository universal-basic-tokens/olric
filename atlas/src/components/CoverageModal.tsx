import React, { useEffect } from "react";
import { ExternalLink, X } from "lucide-react";
import type { AtlasPayload, Language } from "../types";
import { UI_TEXT } from "../i18n/translations";

interface CoverageModalProps {
  atlas: AtlasPayload;
  lang: Language;
  onClose: () => void;
}

export const CoverageModal: React.FC<CoverageModalProps> = ({
  atlas,
  lang,
  onClose,
}) => {
  const t = UI_TEXT[lang];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const { counts } = atlas;
  const rows = [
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
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="audit-modal-title"
      onClick={onClose}
    >
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 id="audit-modal-title">{t.auditModalTitle}</h2>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label={t.auditClose}
          >
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          <p className="audit-total">
            {t.auditTotalCountries}:{" "}
            <strong className="mono-num">{counts.total}</strong>
          </p>

          <ul className="audit-breakdown">
            {rows.map((r) => (
              <li key={r.key} className="audit-row">
                <span>{r.label}</span>
                <span className="mono-num">
                  <strong>{r.count}</strong> (
                  {((r.count / counts.total) * 100).toFixed(1)}%)
                </span>
              </li>
            ))}
          </ul>

          <div className="audit-rules">
            <h3>{t.manifest}</h3>
            <p>{t.pledge}</p>
            <p>
              {
                {
                  tr: "Yaklaştıkça il ve yerel idari sınırlar görünür. Ülkeye göre düzey ve kapsam değişir. Yalnızca ülkeler seçilebilir. Ayrıntılı görünüm OpenFreeMap üzerinden yüklenir.",
                  en: "Zoom in for regional and local administrative boundaries. Levels and coverage vary by country. Only countries can be selected. Detailed tiles load from OpenFreeMap.",
                  de: "Beim Zoomen erscheinen regionale und lokale Verwaltungsgrenzen. Umfang und Ebenen variieren je nach Land. Nur Länder sind auswählbar. Detailkarten stammen von OpenFreeMap.",
                  es: "Amplía para ver límites administrativos regionales y locales. Los niveles y la cobertura varían según el país. Solo se pueden seleccionar países. Los detalles se cargan desde OpenFreeMap.",
                }[lang]
              }
            </p>
            <p>
              {
                {
                  tr: "Işıklar yeni sayfa bağlantılarını gösterir. Cloudflare’ın IP üzerinden tahmin ettiği şehir ve aktif bağlantı sayısı herkese görünür. VPN sonucu etkileyebilir. Uygulama IP adresi ve ziyaret geçmişi saklamaz. Ekonomik göstergeler dönemsel verilerdir.",
                  en: "Lights show new page connections. The city estimated by Cloudflare from IP and the number of connections are public. VPNs can affect this. The app stores no IP addresses or visit history. Economic figures are periodic.",
                  de: "Lichter zeigen neue Seitenverbindungen. Die von Cloudflare anhand der IP geschätzte Stadt und die Verbindungszahl sind öffentlich. VPNs können das Ergebnis beeinflussen. Die App speichert weder IP-Adressen noch Besuchsverläufe. Wirtschaftsdaten sind periodisch.",
                  es: "Las luces indican nuevas conexiones. La ciudad estimada por Cloudflare a partir de la IP y el número de conexiones son públicos. Una VPN puede alterar el resultado. La aplicación no guarda direcciones IP ni historiales de visitas. Los datos económicos son periódicos.",
                }[lang]
              }
            </p>
            <h3>{t.measure}</h3>
            <p>
              {atlas.mode === "monthly"
                ? t.monthlyFormula
                : atlas.mode === "gdp"
                  ? t.macro
                  : t.formula}
            </p>
            <p>{t.rule}</p>
          </div>
          <div className="audit-sources">
            <h3>{t.sourcesLabel}</h3>
            <ul>
              {atlas.mode === "gdp" ? (
                <>
                  <li>
                    <a href="https://data.worldbank.org/indicator/NY.GDP.PCAP.CD">
                      World Bank · NY.GDP.PCAP.CD
                    </a>
                  </li>
                  <li>
                    <a href="https://unstats.un.org/unsd/snaama/Downloads">
                      UN · National Accounts
                    </a>
                  </li>
                  <li>
                    <a href="https://ec.europa.eu/eurostat/databrowser/view/nama_10r_2gdp/default/table">
                      Eurostat · nama_10r_2gdp
                    </a>
                  </li>
                </>
              ) : (
                <>
                  <li>
                    <a
                      href={"https://ilostat.ilo.org/data/"}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      ILOSTAT ·
                      {atlas.mode === "monthly"
                        ? "EAR_EMTA_SEX_CUR_NB_A"
                        : "EAR_EHRA_SEX_CUR_NB_A"}
                      <ExternalLink size={12} />
                    </a>
                  </li>
                  {atlas.mode !== "monthly" && (
                    <li>
                      <a
                        href={atlas.sources.ecb_url}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {atlas.mode === "ecb"
                          ? "ECB · " + atlas.ecb_date
                          : "World Bank · PA.NUS.FCRF"}
                        <ExternalLink size={12} />
                      </a>
                    </li>
                  )}
                </>
              )}
              <li>
                <a
                  href={atlas.sources.natural_earth_url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Natural Earth · Admin 0 (50m), Admin 1 (10m), Populated Places
                  <ExternalLink size={12} />
                </a>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};
