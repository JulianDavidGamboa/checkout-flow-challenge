import { useState } from 'react';
import { initialsOf } from '../productDisplay';

interface Props {
  src: string;
  name: string;
}

export function ProductImage({ src, name }: Props) {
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
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
    />
  );
}
