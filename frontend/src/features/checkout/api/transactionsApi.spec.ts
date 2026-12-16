import { ApiError } from '../../../shared/api/http';
import { jsonResponse } from '../../../test-support/http';
import { makeTransaction } from '../../../test-support/transactions';
import { createTransactionsApi } from './transactionsApi';

const input = {
  productId: 'p-1',
  quantity: 2,
  customer: { fullName: 'Ana Perez', email: 'ana@example.com', phone: '3001234567' },
  delivery: { address: 'Calle 10 # 20-30', city: 'Bogota', region: 'Cundinamarca', notes: '' },
};

describe('createTransactionsApi', () => {
  it('creates a transaction with POST /transactions', async () => {
    const tx = makeTransaction();
    const fetchFn = jest.fn().mockReturnValue(jsonResponse(tx, 201));

    const result = await createTransactionsApi('http://api.test/v1/', fetchFn).create(input);

    expect(result).toEqual(tx);
    expect(fetchFn).toHaveBeenCalledWith(
      'http://api.test/v1/transactions',
      expect.objectContaining({ method: 'POST', body: JSON.stringify(input) }),
    );
  });

  it('reads one with GET /transactions/:id', async () => {
    const tx = makeTransaction({ id: 'tx-9' });
    const fetchFn = jest.fn().mockReturnValue(jsonResponse(tx));
    const signal = new AbortController().signal;

    const result = await createTransactionsApi('http://api.test/v1', fetchFn).get('tx-9', signal);

    expect(result).toEqual(tx);
    expect(fetchFn).toHaveBeenCalledWith(
      'http://api.test/v1/transactions/tx-9',
      expect.objectContaining({ signal }),
    );
  });

  it.each([
    ['null', null],
    ['a string', 'ok'],
    ['no amounts', { ...makeTransaction(), amounts: undefined }],
    [
      'a float amount',
      { ...makeTransaction(), amounts: { ...makeTransaction().amounts, totalCents: 1.5 } },
    ],
    ['a missing status', { ...makeTransaction(), status: undefined }],
  ])('rejects an answer that is %s', async (_name, body) => {
    const fetchFn = jest.fn().mockReturnValue(jsonResponse(body));

    await expect(createTransactionsApi('http://api.test', fetchFn).get('tx-1')).rejects.toEqual(
      new ApiError(200, 'The server sent an unexpected response'),
    );
  });

  it('propagates the server error with its code', async () => {
    const fetchFn = jest
      .fn()
      .mockReturnValue(jsonResponse({ code: 'STOCK_INSUFFICIENT', message: 'Sold out' }, 409));

    await expect(
      createTransactionsApi('http://api.test', fetchFn).create(input),
    ).rejects.toMatchObject({
      status: 409,
      code: 'STOCK_INSUFFICIENT',
    });
  });
});
