import type { CardBrand } from './cardValidation';

/** Simple vector marks, so there is no image to download and nothing to break. */
export function BrandLogo({ brand }: { brand: CardBrand }) {
  if (brand === 'VISA') {
    return (
      <svg className="brand-logo" role="img" aria-label="VISA" viewBox="0 0 48 32">
        <rect width="48" height="32" rx="5" fill="#1434cb" />
        <text
          x="24"
          y="22"
          textAnchor="middle"
          fontFamily="Arial, Helvetica, sans-serif"
          fontSize="15"
          fontWeight="800"
          fontStyle="italic"
          fill="#ffffff"
        >
          VISA
        </text>
      </svg>
    );
  }
  return (
    <svg className="brand-logo" role="img" aria-label="MasterCard" viewBox="0 0 48 32">
      <rect width="48" height="32" rx="5" fill="#ffffff" stroke="#d5d9e0" />
      <circle cx="19" cy="16" r="9" fill="#eb001b" />
      <circle cx="29" cy="16" r="9" fill="#f79e1b" />
      <path d="M24 8.6a9 9 0 0 1 0 14.8 9 9 0 0 1 0-14.8Z" fill="#ff5f00" />
    </svg>
  );
}
