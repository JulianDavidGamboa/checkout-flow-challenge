import {
  InMemoryProductRepository,
  makeProduct,
  PRODUCT_ID,
} from '../../test-support/product.fixtures';
import { GetProductUseCase } from './get-product.use-case';

describe('GetProductUseCase', () => {
  it('returns the product when it exists', async () => {
    const product = makeProduct();
    const useCase = new GetProductUseCase(
      new InMemoryProductRepository([product]),
    );

    expect(await useCase.execute(PRODUCT_ID)).toEqual({
      ok: true,
      value: product,
    });
  });

  it('fails with PRODUCT_NOT_FOUND when it does not exist', async () => {
    const useCase = new GetProductUseCase(new InMemoryProductRepository([]));

    expect(await useCase.execute(PRODUCT_ID)).toMatchObject({
      ok: false,
      error: { code: 'PRODUCT_NOT_FOUND' },
    });
  });
});
