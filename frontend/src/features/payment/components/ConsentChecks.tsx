import { useI18n } from '../../../shared/i18n/i18n';

interface Props {
  termsUrl: string;
  personalDataUrl: string;
  termsChecked: boolean;
  personalDataChecked: boolean;
  onTermsChange: (checked: boolean) => void;
  onPersonalDataChange: (checked: boolean) => void;
}

/** The two acceptances the provider requires: each explicit, each linked to its document. */
export function ConsentChecks({
  termsUrl,
  personalDataUrl,
  termsChecked,
  personalDataChecked,
  onTermsChange,
  onPersonalDataChange,
}: Props) {
  const { t } = useI18n();
  return (
    <div className="consent">
      <label className="consent__item">
        <input
          type="checkbox"
          checked={termsChecked}
          onChange={(event) => onTermsChange(event.target.checked)}
        />
        <span>
          {t('I accept the')}{' '}
          <DocumentLink href={termsUrl}>{t('terms and conditions')}</DocumentLink>.
        </span>
      </label>
      <label className="consent__item">
        <input
          type="checkbox"
          checked={personalDataChecked}
          onChange={(event) => onPersonalDataChange(event.target.checked)}
        />
        <span>
          {t('I authorize the use of my')}{' '}
          <DocumentLink href={personalDataUrl}>{t('personal data')}</DocumentLink>.
        </span>
      </label>
    </div>
  );
}

/** The URL comes from an API response: only https documents become links, never javascript: or data:. */
function isHttps(href: string): boolean {
  try {
    return new URL(href).protocol === 'https:';
  } catch {
    return false;
  }
}

function DocumentLink({ href, children }: { href: string; children: string }) {
  const { t } = useI18n();
  if (!isHttps(href)) return <>{children}</>;
  return (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {children}
      <span className="visually-hidden"> ({t('opens in a new tab')})</span>
    </a>
  );
}
