import { jsonResponse } from '../../../test-support/http';
import { createCardTokenApi } from './cardTokenApi';

const card = {
  number: '4242424242424242',
  cvc: '123',
  expMonth: '12',
  expYear: '30',
  holder: 'ANA PEREZ',
};
const config = { baseUrl: 'https://payments.test/v1/', publicKey: 'pub_test_key' };

describe('createCardTokenApi', () => {
  it('sends the card straight to the provider with the public key and returns the token id', async () => {
    const fetchFn = jest
      .fn()
      .mockReturnValue(jsonResponse({ status: 'CREATED', data: { id: 'tok_1' } }, 201));

    const token = await createCardTokenApi(config, fetchFn).tokenize(card);

    expect(token).toBe('tok_1');
    const [url, init] = fetchFn.mock.calls[0];
    expect(url).toBe('https://payments.test/v1/tokens/cards');
    expect(init.method).toBe('POST');
    expect(init.headers.Authorization).toBe('Bearer pub_test_key');
    expect(JSON.parse(init.body)).toEqual({
      number: '4242424242424242',
      cvc: '123',
      exp_month: '12',
      exp_year: '30',
      card_holder: 'ANA PEREZ',
    });
  });

  it('turns a refusal into a plain message that never repeats the card', async () => {
    const fetchFn = jest.fn().mockReturnValue(
      jsonResponse(
        {
          error: {
            type: 'INPUT_VALIDATION_ERROR',
            messages: { number: ['4242424242424242 is invalid'] },
          },
        },
        422,
      ),
    );

    const failure = await createCardTokenApi(config, fetchFn)
      .tokenize(card)
      .catch((error: unknown) => error);

    expect(failure).toMatchObject({
      status: 422,
      code: 'CARD_REJECTED',
      message: 'We could not verify this card. Check the details and try again.',
    });
    expect(JSON.stringify(failure) + String((failure as Error).message)).not.toContain('4242');
  });

  it('says card payments are unavailable when the provider refuses our key', async () => {
    const fetchFn = jest
      .fn()
      .mockReturnValue(jsonResponse({ error: { type: 'INVALID_ACCESS_TOKEN' } }, 401));

    await expect(createCardTokenApi(config, fetchFn).tokenize(card)).rejects.toMatchObject({
      status: 401,
      message: 'Card payments are not available right now. Please try again later.',
    });
  });

  it('reports an unreachable provider', async () => {
    const fetchFn = jest.fn().mockRejectedValue(new TypeError('Failed to fetch'));

    await expect(createCardTokenApi(config, fetchFn).tokenize(card)).rejects.toMatchObject({
      status: 0,
      message: 'Could not reach the server. Check your connection and try again.',
    });
  });

  it.each([null, {}, { data: {} }, { data: { id: '' } }, { data: { id: 5 } }])(
    'rejects an answer without a token id: %j',
    async (answer) => {
      const fetchFn = jest.fn().mockReturnValue(jsonResponse(answer, 201));

      await expect(createCardTokenApi(config, fetchFn).tokenize(card)).rejects.toMatchObject({
        message: 'The payment provider sent an unexpected response',
      });
    },
  );
});
