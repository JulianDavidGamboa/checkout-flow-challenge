const PLACEHOLDERS = [0, 1, 2, 3, 4, 5];

/** Same silhouette as a card, so the grid does not jump when the real products arrive. */
export function ProductSkeleton() {
  return (
    <div className="product-grid" aria-hidden="true">
      {PLACEHOLDERS.map((key) => (
        <div className="product-card product-card--skeleton" key={key}>
          <div className="product-card__frame" />
          <div className="product-card__body">
            <span className="skeleton-line skeleton-line--title" />
            <span className="skeleton-line" />
            <span className="skeleton-line skeleton-line--short" />
          </div>
        </div>
      ))}
    </div>
  );
}
