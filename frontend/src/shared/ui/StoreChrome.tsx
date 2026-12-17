import { LANGS, useI18n } from '../i18n/i18n';
import type { Lang } from '../i18n/i18n';

/** The store's own name and mark. Placeholder branding: change here and the whole site follows. */
export const STORE_NAME = 'Deskhaus';

function Mark() {
  return (
    <svg className="store-header__mark" viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <rect width="32" height="32" rx="9" fill="currentColor" />
      <path
        d="M9 11h14l-1.6 9.2a2 2 0 0 1-2 1.6h-6.8a2 2 0 0 1-2-1.6L9 11Zm0 0-.7-2.6H6"
        fill="none"
        stroke="#fff"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function Lock() {
  return (
    <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true" focusable="false">
      <path
        d="M6 9V6.5a4 4 0 0 1 8 0V9m-9.5 0h11a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1v-6a1 1 0 0 1 1-1Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

const LANGUAGE_NAMES: Record<Lang, string> = { en: 'English', es: 'Español' };

/** First stop for keyboard and screen reader users: jumps over the header to the page itself. */
export function SkipLink() {
  const { t } = useI18n();
  return (
    <a className="skip-link" href="#main">
      {t('Skip to the main content')}
    </a>
  );
}

/** Each option is named in its own language and tagged with it, so a screen reader pronounces it properly. */
function LanguageSwitcher() {
  const { t, lang, setLang } = useI18n();
  return (
    <div className="lang-switch" role="group" aria-label={t('Language')}>
      {LANGS.map((option) => (
        <button
          key={option}
          type="button"
          lang={option}
          className="lang-switch__option"
          aria-pressed={lang === option}
          onClick={() => setLang(option)}
        >
          {LANGUAGE_NAMES[option]}
        </button>
      ))}
    </div>
  );
}

/** The mark and the secure-payment note are plain text; the language switcher is the only control. */
export function StoreHeader({ inert = false }: { inert?: boolean }) {
  const { t } = useI18n();
  return (
    <header className="store-header" inert={inert}>
      <div className="store-header__inner">
        <p className="store-header__brand">
          <Mark />
          <span>{STORE_NAME}</span>
        </p>
        <p className="store-header__secure">
          <Lock />
          <span>{t('Secure card payment')}</span>
        </p>
        <LanguageSwitcher />
      </div>
    </header>
  );
}

export function StoreFooter({ inert = false }: { inert?: boolean }) {
  const { t } = useI18n();
  return (
    <footer className="store-footer" inert={inert}>
      <div className="store-footer__inner">
        <p className="store-footer__brand">{STORE_NAME}</p>
        <p className="store-footer__note">
          {t('Your card details go straight to the payment provider. We never see or store them.')}
        </p>
        <p className="store-footer__demo">
          {t('Demo store: payments run in the provider sandbox and no real charge is made.')}
        </p>
      </div>
    </footer>
  );
}
