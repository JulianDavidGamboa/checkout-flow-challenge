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
  return (
    <div className="consent">
      <label className="consent__item">
        <input
          type="checkbox"
          checked={termsChecked}
          onChange={(event) => onTermsChange(event.target.checked)}
        />
        <span>
          I accept the <DocumentLink href={termsUrl}>terms and conditions</DocumentLink>.
        </span>
      </label>
      <label className="consent__item">
        <input
          type="checkbox"
          checked={personalDataChecked}
          onChange={(event) => onPersonalDataChange(event.target.checked)}
        />
        <span>
          I authorize the use of my{' '}
          <DocumentLink href={personalDataUrl}>personal data</DocumentLink>.
        </span>
      </label>
    </div>
  );
}

function DocumentLink({ href, children }: { href: string; children: string }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  );
}
