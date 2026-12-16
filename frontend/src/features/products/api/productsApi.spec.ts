import { ApiError } from '../../../shared/api/http';
import { jsonResponse } from '../../../test-support/http';
import { makeProduct } from '../../../test-support/products';
import { createProductsApi } from './productsApi';

const ok = (body: unknown) => jsonResponse(body);

describe('createProductsApi', () => {
  it('lists products from GET /products', async () => {
    const products = [makeProduct(), makeProduct({ id: 'b', name: 'Mouse' })];
    const fetchFn = jest.fn().mockReturnValue(ok(products));

    const result = await createProductsApi('http://api.test/api/v1', fetchFn).list();

    expect(result).toEqual(products);
    expect(fetchFn).toHaveBeenCalledWith(
      'http://api.test/api/v1/products',
      expect.objectContaining({ headers: { Accept: 'application/json' } }),
    );
  });

  it('does not double the slash when the base url ends with one', async () => {
    const fetchFn = jest.fn().mockReturnValue(ok([]));

    await createProductsApi('http://api.test/api/v1/', fetchFn).list();

    expect(fetchFn.mock.calls[0][0]).toBe('http://api.test/api/v1/products');
  });

  it('passes the abort signal through', async () => {
    const fetchFn = jest.fn().mockReturnValue(ok([]));
    const controller = new AbortController();

    await createProductsApi('http://api.test', fetchFn).list(controller.signal);

    expect(fetchFn.mock.calls[0][1].signal).toBe(controller.signal);
  });

  it('rejects a response that is not a list of products', async () => {
    const fetchFn = jest.fn().mockReturnValue(ok({ products: [] }));

    await expect(createProductsApi('http://api.test', fetchFn).list()).rejects.toMatchObject({
      name: 'ApiError',
      message: 'The server sent an unexpected response',
    });
  });

  it('rejects a list holding an item without the fields the page needs', async () => {
    const fetchFn = jest.fn().mockReturnValue(ok([{ id: 'x', name: 'Broken' }]));

    await expect(createProductsApi('http://api.test', fetchFn).list()).rejects.toBeInstanceOf(
      ApiError,
    );
  });

  it('propagates http errors', async () => {
    const fetchFn = jest.fn().mockReturnValue(jsonResponse({}, 500));

    await expect(createProductsApi('http://api.test', fetchFn).list()).rejects.toMatchObject({
      status: 500,
    });
  });
});
