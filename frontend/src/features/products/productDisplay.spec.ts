import { makeProduct } from '../../test-support/products';
import { visibleProducts } from './productDisplay';

const catalogue = [
  makeProduct({
    id: 'a',
    name: 'Wireless Headphones',
    description: 'Over-ear',
    priceCents: 18990000,
  }),
  makeProduct({
    id: 'b',
    name: 'Mechanical Keyboard',
    description: 'Hot-swappable',
    priceCents: 24990000,
  }),
  makeProduct({
    id: 'c',
    name: 'Ergonomic Mouse',
    description: 'Reduces wrist strain',
    priceCents: 9990000,
  }),
  makeProduct({ id: 'd', name: 'Webcam 1080p', description: 'Autofocus', priceCents: 14990000 }),
];

const ids = (list: { id: string }[]) => list.map((p) => p.id);

describe('visibleProducts', () => {
  it('keeps the catalogue order when nothing is asked', () => {
    expect(ids(visibleProducts(catalogue, '', 'featured'))).toEqual(['a', 'b', 'c', 'd']);
  });

  it('finds a product by part of its name, ignoring case', () => {
    expect(ids(visibleProducts(catalogue, 'KEYB', 'featured'))).toEqual(['b']);
  });

  it('also looks in the description', () => {
    expect(ids(visibleProducts(catalogue, 'wrist', 'featured'))).toEqual(['c']);
  });

  it('ignores accents on both sides', () => {
    const list = [makeProduct({ id: 'x', name: 'Soporte ergonómico', description: '' })];
    expect(ids(visibleProducts(list, 'ergonomico', 'featured'))).toEqual(['x']);
    expect(ids(visibleProducts(catalogue, 'ergonómic', 'featured'))).toEqual(['c']);
  });

  it('ignores surrounding spaces and treats a blank search as no search', () => {
    expect(ids(visibleProducts(catalogue, '  mouse ', 'featured'))).toEqual(['c']);
    expect(visibleProducts(catalogue, '   ', 'featured')).toHaveLength(4);
  });

  it('returns nothing when no product matches', () => {
    expect(visibleProducts(catalogue, 'refrigerator', 'featured')).toEqual([]);
  });

  it('sorts by price, cheapest first', () => {
    expect(ids(visibleProducts(catalogue, '', 'price-asc'))).toEqual(['c', 'd', 'a', 'b']);
  });

  it('sorts by price, most expensive first', () => {
    expect(ids(visibleProducts(catalogue, '', 'price-desc'))).toEqual(['b', 'a', 'd', 'c']);
  });

  it('sorts by name, A to Z', () => {
    expect(ids(visibleProducts(catalogue, '', 'name'))).toEqual(['c', 'b', 'd', 'a']);
  });

  it('searches and sorts together', () => {
    expect(ids(visibleProducts(catalogue, 'e', 'price-asc'))).toEqual(['c', 'd', 'a', 'b']);
  });

  it('does not change the list it was given', () => {
    const before = ids(catalogue);
    visibleProducts(catalogue, '', 'price-desc');
    expect(ids(catalogue)).toEqual(before);
  });
});
