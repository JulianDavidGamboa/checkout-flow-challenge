import type { IncomingMessage, ServerResponse } from 'http';
import { buildLoggerOptions } from './logger.config';
import type { HttpLogOptions } from './logger.config';

function options(): HttpLogOptions {
  return buildLoggerOptions('info').pinoHttp;
}

function fakeReq(headers: Record<string, string> = {}, url = '/api/v1/x') {
  return { headers, url, method: 'GET' } as unknown as IncomingMessage;
}

function fakeRes() {
  const headers: Record<string, string> = {};
  return {
    headers,
    setHeader: (k: string, v: string) => {
      headers[k] = v;
    },
  } as unknown as ServerResponse & { headers: Record<string, string> };
}

describe('buildLoggerOptions', () => {
  it('uses the level it was given', () => {
    expect(buildLoggerOptions('warn').pinoHttp.level).toBe('warn');
  });

  it('assigns a request id and echoes it in the response header', () => {
    const res = fakeRes();
    const id = options().genReqId(
      fakeReq({ 'x-request-id': 'caller-id-1234' }),
      res,
    );

    expect(id).toBe('caller-id-1234');
    expect(res.headers['x-request-id']).toBe('caller-id-1234');
  });

  it('logs the path without the query string, so PII in a URL never reaches the logs', () => {
    const serialized = options().serializers.req({
      id: 'r1',
      method: 'GET',
      url: '/api/v1/customers?email=ana@example.com',
    });

    expect(serialized).toEqual({
      id: 'r1',
      method: 'GET',
      url: '/api/v1/customers',
    });
  });

  it('redacts credentials headers', () => {
    expect(options().redact).toEqual(
      expect.arrayContaining([
        'req.headers.authorization',
        'req.headers.cookie',
        'res.headers["set-cookie"]',
      ]),
    );
  });

  it.each([
    [200, 'info'],
    [302, 'info'],
    [404, 'warn'],
    [422, 'warn'],
    [500, 'error'],
    [502, 'error'],
  ])('logs status %i at %s', (status, level) => {
    const res = { statusCode: status } as ServerResponse;
    expect(options().customLogLevel(fakeReq(), res, undefined)).toBe(level);
  });

  it('logs a thrown error at error level whatever the status', () => {
    const res = { statusCode: 200 } as ServerResponse;
    expect(options().customLogLevel(fakeReq(), res, new Error('boom'))).toBe(
      'error',
    );
  });

  it('does not log the probes that load balancers hit every few seconds', () => {
    const ignore = options().autoLogging.ignore;
    expect(ignore(fakeReq({}, '/api/v1/health'))).toBe(true);
    expect(ignore(fakeReq({}, '/api/v1/health/ready'))).toBe(true);
    expect(ignore(fakeReq({}, '/api/v1/products'))).toBe(false);
  });
});
