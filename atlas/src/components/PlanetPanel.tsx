import { Globe, ExternalLink } from "lucide-react";
import type { Language } from "../types";
import { spaceText } from "./Space";

// NASA Planetary Fact Sheet (metric), indexed by Space's body IDs.
// Order from Sun, equatorial diameter km, mean distance million km,
// orbital period Earth days, solar day hours, gravity m/s².
const facts = [
  [4, 6792, 228, 687, 24.7, 3.7],
  [6, 120536, 1432, 10747, 10.7, 9],
  [8, 49528, 4515, 59800, 16.1, 11],
  [5, 142984, 778.5, 4331, 9.9, 23.1],
  [7, 51118, 2867, 30589, 17.2, 8.7],
  [2, 12104, 108.2, 224.7, 2802, 8.9],
  [1, 4879, 57.9, 88, 4222.6, 3.7],
];
const copy = {
  tr: [
    "Kayalık gezegen",
    "Gaz devi",
    "Buz devi",
    "Güneş’e ortalama uzaklık",
    "milyon km",
    "Ekvator çapı",
    "Yörünge süresi",
    "Dünya günü",
    "Güneş günü",
    "saat",
    "Yerçekimi",
  ],
  en: [
    "Rocky planet",
    "Gas giant",
    "Ice giant",
    "Mean distance from the Sun",
    "million km",
    "Equatorial diameter",
    "Orbital period",
    "Earth days",
    "Solar day",
    "hours",
    "Gravity",
  ],
  de: [
    "Gesteinsplanet",
    "Gasriese",
    "Eisriese",
    "Mittlere Sonnenentfernung",
    "Mio. km",
    "Äquatordurchmesser",
    "Umlaufzeit",
    "Erdtage",
    "Sonnentag",
    "Stunden",
    "Schwerkraft",
  ],
  es: [
    "Planeta rocoso",
    "Gigante gaseoso",
    "Gigante helado",
    "Distancia media al Sol",
    "millones de km",
    "Diámetro ecuatorial",
    "Periodo orbital",
    "días terrestres",
    "Día solar",
    "horas",
    "Gravedad",
  ],
};
export function PlanetPanel({
  id,
  lang,
  back,
}: {
  id: number;
  lang: Language;
  back: () => void;
}) {
  const [rank, diameter, distance, year, day, gravity] = facts[id],
    t = copy[lang],
    names = spaceText(lang);
  const fmt = new Intl.NumberFormat(lang).format;
  return (
    <aside
      className="sidebar planet-info"
      aria-label={names[id]}
      aria-live="polite"
    >
      <div className="orbit-heading">
        {names[9]}
        <span>0{rank} / 08</span>
      </div>
      <h2>{names[id]}</h2>
      <p>{t[rank <= 4 ? 0 : rank <= 6 ? 1 : 2]}</p>
      <div className="orbit-key" aria-hidden="true">
        {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
          <i key={i} className={i === rank ? "here" : ""} />
        ))}
      </div>
      <div className="distance">
        {t[3]}
        <strong>
          {fmt(distance)} <small>{t[4]}</small>
        </strong>
      </div>
      <dl>
        {[
          [t[5], fmt(diameter) + " km"],
          [t[6], fmt(year) + " " + t[7]],
          [t[8], fmt(day) + " " + t[9]],
          [t[10], fmt(gravity) + " m/s²"],
        ].map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      <button className="primary" onClick={back}>
        <Globe size={16} />
        {names[7]}
      </button>
      <a
        href="https://nssdc.gsfc.nasa.gov/planetary/factsheet/"
        target="_blank"
        rel="noreferrer"
      >
        NASA · Planetary Fact Sheet <ExternalLink size={12} />
      </a>
    </aside>
  );
}
