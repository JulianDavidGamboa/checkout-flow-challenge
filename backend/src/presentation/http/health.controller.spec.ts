import { ServiceUnavailableException } from '@nestjs/common';
import type { ReadinessProbe } from '../../application/ports/readiness-probe';
import { HealthController } from './health.controller';

function controller(ready: boolean | Error): HealthController {
  const probe: ReadinessProbe = {
    isReady: () =>
      ready instanceof Error ? Promise.reject(ready) : Promise.resolve(ready),
  };
  return new HealthController(probe);
}

describe('HealthController', () => {
  it('reports the service as up', () => {
    expect(controller(true).check()).toEqual({ status: 'ok' });
  });

  it('is ready when the database answers', async () => {
    await expect(controller(true).ready()).resolves.toEqual({
      status: 'ready',
    });
  });

  it('answers 503 when the database is not ready', async () => {
    await expect(controller(false).ready()).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('answers 503 (not 500) when the probe itself throws, without leaking the cause', async () => {
    const error = await controller(new Error('connect ECONNREFUSED 10.0.0.5'))
      .ready()
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ServiceUnavailableException);
    expect(
      JSON.stringify((error as ServiceUnavailableException).getResponse()),
    ).not.toContain('10.0.0.5');
  });
});
