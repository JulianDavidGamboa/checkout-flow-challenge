import { useState } from 'react';
import { initialsOf } from '../productDisplay';

interface Props {
  src: string;
  name: string;
  /** The first picture on screen is the LCP: load it right away. */
  priority?: boolean;
}

export function ProductImage({ src, name, priority = false }: Props) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className="product-card__fallback"
        data-testid="product-image-fallback"
        aria-hidden="true"
      >
        {initialsOf(name)}
      </div>
    );
  }

  return (
    <img
      className="product-card__img"
      src={src}
      alt={name}
      width={640}
      height={480}
      loading={priority ? 'eager' : 'lazy'}
      fetchPriority={priority ? 'high' : 'auto'}
      decoding="async"
      onError={() => setFailed(true)}
    />
  );
}
