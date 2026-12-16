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

  describe('pay', () => {
    const payment = {
      cardToken: 'tok_1',
      acceptanceToken: 'acc_1',
      personalDataAuthToken: 'pda_1',
      installments: 1,
    };

    it('charges with POST /transactions/:id/pay and returns the transaction', async () => {
      const tx = makeTransaction({ id: 'tx-3', status: 'APPROVED' });
      const fetchFn = jest.fn().mockReturnValue(jsonResponse(tx));

      const result = await createTransactionsApi('http://api.test/v1', fetchFn).pay(
        'tx-3',
        payment,
      );

      expect(result).toEqual(tx);
      expect(fetchFn).toHaveBeenCalledWith(
        'http://api.test/v1/transactions/tx-3/pay',
        expect.objectContaining({ method: 'POST', body: JSON.stringify(payment) }),
      );
    });

    it('treats 202 (still pending at the provider) as an answer, not an error', async () => {
      const tx = makeTransaction({ status: 'PENDING' });
      const fetchFn = jest.fn().mockReturnValue(jsonResponse(tx, 202));

      await expect(
        createTransactionsApi('http://api.test', fetchFn).pay('tx-1', payment),
      ).resolves.toEqual(tx);
    });

    it('propagates a refusal with its code', async () => {
      const fetchFn = jest
        .fn()
        .mockReturnValue(
          jsonResponse({ code: 'PAYMENT_REJECTED', message: 'Token already used' }, 422),
        );

      await expect(
        createTransactionsApi('http://api.test', fetchFn).pay('tx-1', payment),
      ).rejects.toMatchObject({
        status: 422,
        code: 'PAYMENT_REJECTED',
      });
    });
  });
});
