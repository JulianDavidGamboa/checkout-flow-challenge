import { jsonResponse, textResponse } from '../../test-support/http';
import { ApiError, getJson } from './http';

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
