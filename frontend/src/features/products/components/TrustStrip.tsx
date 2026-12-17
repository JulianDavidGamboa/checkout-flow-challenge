import type { ReactNode } from 'react';
import { useI18n } from '../../../shared/i18n/i18n';
import type { MessageKey } from '../../../shared/i18n/es';

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg
      className="trust__icon"
      viewBox="0 0 24 24"
      width="22"
      height="22"
      aria-hidden="true"
      focusable="false"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  );
}

const ITEMS: { text: MessageKey; icon: ReactNode }[] = [
  {
    text: 'Secure card payment',
    icon: (
      <path d="M7 11V8a5 5 0 0 1 10 0v3M6 11h12a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1Z" />
    ),
  },
  {
    text: 'Pay by card in minutes',
    icon: <path d="M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />,
  },
  {
    text: 'Delivery fee shown up front',
    icon: (
      <path d="M3 7h11v9H3V7Zm11 3h4l3 3v3h-7v-6ZM7 19a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Zm10 0a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z" />
    ),
  },
  { text: 'Live stock', icon: <path d="m3 8 9-5 9 5v8l-9 5-9-5V8Zm9 5 9-5M12 13v8M12 13 3 8" /> },
];

/** The promises a shopper wants to see before paying, one row of short facts. */
export function TrustStrip() {
  const { t } = useI18n();
  return (
    <ul className="trust">
      {ITEMS.map((item) => (
        <li className="trust__item" key={item.text}>
          <Icon>{item.icon}</Icon>
          <span>{t(item.text)}</span>
        </li>
      ))}
    </ul>
  );
}
