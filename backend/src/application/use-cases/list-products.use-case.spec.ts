import {
  InMemoryProductRepository,
  makeProduct,
} from '../../test-support/product.fixtures';
import { ListProductsUseCase } from './list-products.use-case';

describe('ListProductsUseCase', () => {
  it('returns every product with its stock', async () => {
    const products = [
      makeProduct(),
      makeProduct({ id: 'other', name: 'Mouse', stock: 0 }),
    ];
    const useCase = new ListProductsUseCase(
      new InMemoryProductRepository(products),
    );

    const result = await useCase.execute();

    expect(result).toEqual({ ok: true, value: products });
  });

  it('returns an empty list when there are no products', async () => {
    const useCase = new ListProductsUseCase(new InMemoryProductRepository([]));

    expect(await useCase.execute()).toEqual({ ok: true, value: [] });
  });
});
