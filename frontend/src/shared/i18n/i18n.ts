import { createContext, useContext } from 'react';
import { es, esByCode } from './es';
import type { MessageKey } from './es';

export type Lang = 'en' | 'es';
export const LANGS: readonly Lang[] = ['en', 'es'];

type Params = Record<string, string | number>;

export interface I18n {
  lang: Lang;
  setLang: (lang: Lang) => void;
  /** A text this app owns. English is the key itself; other languages come from the dictionary. */
  t: (key: MessageKey, params?: Params) => string;
  /** A text that came from somewhere else (the server): translated when its code or wording is known. */
  failure: (failure: { message: string; code: string | null }) => string;
}

export const STORAGE_KEY = 'lang';

function fill(template: string, params?: Params): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in params ? String(params[name]) : match,
  );
}

export function build(lang: Lang, setLang: (lang: Lang) => void): I18n {
  const translate = (key: MessageKey, params?: Params) =>
    fill(lang === 'es' ? es[key] : key, params);
  return {
    lang,
    setLang,
    t: translate,
    failure: ({ message, code }) => {
      if (lang === 'es') {
        if (code && esByCode[code]) return esByCode[code];
        if (message in es) return es[message as MessageKey];
      }
      return message;
    },
  };
}

// Without a provider (most unit tests) everything is in English.
export const I18nContext = createContext<I18n>(build('en', () => {}));

export function useI18n(): I18n {
  return useContext(I18nContext);
}

/** The saved choice, else the browser's language, else English. */
export function initialLang(): Lang {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'en' || saved === 'es') return saved;
  } catch {
    // Storage can be blocked; the browser language still decides.
  }
  return navigator.language?.toLowerCase().startsWith('es') ? 'es' : 'en';
}
