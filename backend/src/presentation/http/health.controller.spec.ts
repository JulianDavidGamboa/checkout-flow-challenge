import { HealthController } from './health.controller';

describe('HealthController', () => {
  it('reports the service as up', () => {
    const controller = new HealthController();

    expect(controller.check()).toEqual({ status: 'ok' });
  });
});
