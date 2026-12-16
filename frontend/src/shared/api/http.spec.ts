import { jsonResponse, textResponse } from '../../test-support/http';
import { ApiError, getJson, postJson } from './http';

const response = jsonResponse;

describe('getJson', () => {
  it('requests the url with a JSON accept header and returns the parsed body', async () => {
    const fetchFn = jest.fn().mockReturnValue(response({ ok: true }));
    const controller = new AbortController();

    const body = await getJson('http://api.test/x', fetchFn, controller.signal);

    expect(body).toEqual({ ok: true });
    expect(fetchFn).toHaveBeenCalledWith('http://api.test/x', {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
  });

  it('throws an ApiError carrying the status and the server message', async () => {
    const fetchFn = jest
      .fn()
      .mockReturnValue(response({ code: 'PRODUCT_NOT_FOUND', message: 'Missing' }, 404));

    await expect(getJson('http://api.test/x', fetchFn)).rejects.toMatchObject({
      name: 'ApiError',
      status: 404,
      code: 'PRODUCT_NOT_FOUND',
      message: 'Missing',
    });
  });

  it('falls back to a generic message when the error body is not usable', async () => {
    const fetchFn = jest.fn().mockReturnValue(textResponse(502));

    const error = await getJson('http://api.test/x', fetchFn).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 502,
      message: 'The server answered with an error (502)',
    });
  });

  it('turns a network failure into an ApiError with status 0', async () => {
    const fetchFn = jest.fn().mockRejectedValue(new TypeError('Failed to fetch'));

    await expect(getJson('http://api.test/x', fetchFn)).rejects.toMatchObject({
      name: 'ApiError',
      status: 0,
      message: 'Could not reach the server. Check your connection and try again.',
    });
  });

  it('lets an abort through untouched so callers can ignore it', async () => {
    const abort = new DOMException('Aborted', 'AbortError');
    const fetchFn = jest.fn().mockRejectedValue(abort);

    await expect(getJson('http://api.test/x', fetchFn)).rejects.toBe(abort);
  });
});

describe('postJson', () => {
  it('sends the body as JSON and returns the parsed answer', async () => {
    const fetchFn = jest.fn().mockReturnValue(jsonResponse({ id: 'tx-1' }, 201));

    const result = await postJson('http://api.test/transactions', { quantity: 1 }, fetchFn);

    expect(result).toEqual({ id: 'tx-1' });
    expect(fetchFn).toHaveBeenCalledWith('http://api.test/transactions', {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: '{"quantity":1}',
      signal: undefined,
    });
  });

  it('turns an error answer into an ApiError carrying the server code', async () => {
    const fetchFn = jest
      .fn()
      .mockReturnValue(jsonResponse({ code: 'STOCK_INSUFFICIENT', message: 'Only 1 left' }, 409));

    await expect(postJson('http://api.test/x', {}, fetchFn)).rejects.toMatchObject({
      name: 'ApiError',
      status: 409,
      code: 'STOCK_INSUFFICIENT',
      message: 'Only 1 left',
    });
  });

  it('reports an unreachable server in plain words', async () => {
    const fetchFn = jest.fn().mockRejectedValue(new TypeError('Failed to fetch'));

    await expect(postJson('http://api.test/x', {}, fetchFn)).rejects.toMatchObject({
      status: 0,
      message: 'Could not reach the server. Check your connection and try again.',
    });
  });
});

describe('postJson with extra headers', () => {
  it('adds them to the JSON headers', async () => {
    const fetchFn = jest.fn().mockReturnValue(jsonResponse({}, 201));

    await postJson('http://api.test/x', {}, fetchFn, undefined, { Authorization: 'Bearer k' });

    expect(fetchFn.mock.calls[0][1].headers).toEqual({
      Accept: 'application/json',
      'Content-Type': 'application/json',
      Authorization: 'Bearer k',
    });
  });
});
