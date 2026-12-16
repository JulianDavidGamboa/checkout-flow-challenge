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

/** Static page chrome: nothing here is interactive, so it is safe while a dialog is open. */
export function StoreHeader() {
  return (
    <header className="store-header">
      <div className="store-header__inner">
        <p className="store-header__brand">
          <Mark />
          <span>{STORE_NAME}</span>
        </p>
        <p className="store-header__secure">
          <Lock />
          <span>Secure card payment</span>
        </p>
      </div>
    </header>
  );
}

export function StoreFooter() {
  return (
    <footer className="store-footer">
      <div className="store-footer__inner">
        <p className="store-footer__brand">{STORE_NAME}</p>
        <p className="store-footer__note">
          Your card details go straight to the payment provider. We never see or store them.
        </p>
      </div>
    </footer>
  );
}
