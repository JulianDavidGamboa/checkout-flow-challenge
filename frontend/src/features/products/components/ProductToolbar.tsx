import { useI18n } from '../../../shared/i18n/i18n';
import type { MessageKey } from '../../../shared/i18n/es';
import { SORT_KEYS } from '../productDisplay';
import type { SortKey } from '../productDisplay';

const SORT_LABELS: Record<SortKey, MessageKey> = {
  featured: 'Featured',
  'price-asc': 'Price: low to high',
  'price-desc': 'Price: high to low',
  name: 'Name: A to Z',
};

interface Props {
  query: string;
  sort: SortKey;
  shown: number;
  onQuery: (query: string) => void;
  onSort: (sort: SortKey) => void;
}

/** Controlled by the page: it only renders the inputs and reports what the shopper typed or chose. */
export function ProductToolbar({ query, sort, shown, onQuery, onSort }: Props) {
  const { t } = useI18n();
  return (
    <div className="toolbar">
      <div className="toolbar__search">
        <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true" focusable="false">
          <path
            d="m14 14 3.5 3.5M8.5 15a6.5 6.5 0 1 1 0-13 6.5 6.5 0 0 1 0 13Z"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
        </svg>
        <input
          className="toolbar__input"
          type="search"
          name="q"
          autoComplete="off"
          aria-label={t('Search products')}
          placeholder={t('Search products')}
          value={query}
          onChange={(event) => onQuery(event.target.value)}
        />
      </div>
      <p className="toolbar__count">
        {shown === 1 ? t('Showing 1 product') : t('Showing {n} products', { n: shown })}
      </p>
      <label className="toolbar__sort">
        <span className="toolbar__sort-label">{t('Sort by')}</span>
        <select
          className="toolbar__select"
          value={sort}
          onChange={(event) => onSort(event.target.value as SortKey)}
        >
          {SORT_KEYS.map((key) => (
            <option key={key} value={key}>
              {t(SORT_LABELS[key])}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
