import { ApiError } from '../../../shared/api/http';
import { jsonResponse } from '../../../test-support/http';
import { createAcceptanceApi } from './acceptanceApi';

const body = {
  acceptanceToken: { token: 'acc_1', permalink: 'https://docs.test/terms.pdf' },
  personalDataAuth: { token: 'pda_1', permalink: 'https://docs.test/data.pdf' },
};

describe('createAcceptanceApi', () => {
  it('reads the pair of tokens and documents from GET /payments/acceptance', async () => {
    const fetchFn = jest.fn().mockReturnValue(jsonResponse(body));

    const result = await createAcceptanceApi('http://api.test/v1/', fetchFn).get();

    expect(result).toEqual(body);
    expect(fetchFn).toHaveBeenCalledWith(
      'http://api.test/v1/payments/acceptance',
      expect.objectContaining({ headers: { Accept: 'application/json' } }),
    );
  });

  it.each([
    ['not an object', 'x'],
    ['a missing pair', { acceptanceToken: body.acceptanceToken }],
    ['an empty token', { ...body, acceptanceToken: { token: '', permalink: 'https://x.test' } }],
    ['a missing link', { ...body, personalDataAuth: { token: 'pda_1' } }],
  ])('rejects %s', async (_name, answer) => {
    const fetchFn = jest.fn().mockReturnValue(jsonResponse(answer));

    await expect(createAcceptanceApi('http://api.test', fetchFn).get()).rejects.toEqual(
      new ApiError(200, 'The server sent an unexpected response'),
    );
  });

  it('propagates the server error', async () => {
    const fetchFn = jest
      .fn()
      .mockReturnValue(
        jsonResponse({ code: 'PAYMENT_PROVIDER_UNAVAILABLE', message: 'Down' }, 502),
      );

    await expect(createAcceptanceApi('http://api.test', fetchFn).get()).rejects.toMatchObject({
      status: 502,
      code: 'PAYMENT_PROVIDER_UNAVAILABLE',
    });
  });
});
