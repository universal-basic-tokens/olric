import tr from "flag-icons/flags/4x3/tr.svg?inline";
import en from "flag-icons/flags/4x3/gb.svg?inline";
import de from "flag-icons/flags/4x3/de.svg?inline";
import es from "flag-icons/flags/4x3/es.svg?inline";
import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import type { Language } from "../types";
const choices = {
  tr: ["TUR", "Türkçe", "Dil"],
  en: ["GBR", "English", "Language"],
  de: ["DEU", "Deutsch", "Sprache"],
  es: ["ESP", "Español", "Idioma"],
};
const flag = (l: Language) => (
  <img width="22" height="16" src={{ tr, en, de, es }[l]} alt="" />
);
export function LanguagePicker({
  lang,
  change,
}: {
  lang: Language;
  change: (l: Language) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    function outside(e: PointerEvent) {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);
  return (
    <div
      className="picker"
      ref={ref}
      onClick={(e) => e.stopPropagation()}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setOpen(false);
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.stopPropagation();
          setOpen(false);
          trigger.current?.focus();
        }
        if (["ArrowDown", "ArrowUp"].includes(e.key)) {
          e.preventDefault();
          setOpen(true);
          const step = e.key === "ArrowDown" ? 1 : -1;
          requestAnimationFrame(() => {
            const buttons = Array.from(
              ref.current?.querySelectorAll<HTMLButtonElement>("[data-lang]") ||
                [],
            );
            const i = buttons.indexOf(
              document.activeElement as HTMLButtonElement,
            );
            buttons[
              i < 0
                ? step > 0
                  ? 0
                  : buttons.length - 1
                : (i + step + buttons.length) % buttons.length
            ]?.focus();
          });
        }
      }}
    >
      <button
        ref={trigger}
        className="language"
        value={lang}
        aria-label={choices[lang][2] + " · " + choices[lang][1]}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        {flag(lang)}
        <span>{lang.toUpperCase()}</span>
        <ChevronDown size={14} />
      </button>
      {open && (
        <div className="languages" role="group" aria-label={choices[lang][2]}>
          {(Object.keys(choices) as Language[]).map((l) => (
            <button
              key={l}
              data-lang={l}
              lang={l}
              aria-pressed={lang === l}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                change(l);
                setOpen(false);
                trigger.current?.focus();
              }}
            >
              {flag(l)}
              {choices[l][1]}
              {lang === l && <Check size={16} />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
