import { err, ok } from '../../domain/shared/result';
import {
  FakePaymentGateway,
  providerTx,
} from '../../test-support/fake-payment.gateway';
import { awaitFinalStatus } from './await-final-status';

const options = { attempts: 4, intervalMs: 500 };

describe('awaitFinalStatus', () => {
  it('returns immediately when the first read is already final', async () => {
    const gateway = new FakePaymentGateway();
    gateway.getResults.push(ok(providerTx('APPROVED')));
    const sleep = jest.fn().mockResolvedValue(undefined);

    const result = await awaitFinalStatus(gateway, 'prov-1', options, sleep);

    expect(result).toEqual(ok(providerTx('APPROVED')));
    expect(gateway.getCalls).toBe(1);
    expect(sleep).not.toHaveBeenCalled();
  });

  it('keeps polling with the configured interval until the status is final', async () => {
    const gateway = new FakePaymentGateway();
    gateway.getResults.push(
      ok(providerTx('PENDING')),
      ok(providerTx('PENDING')),
      ok(providerTx('DECLINED')),
    );
    const sleep = jest.fn().mockResolvedValue(undefined);

    const result = await awaitFinalStatus(gateway, 'prov-1', options, sleep);

    expect(result).toEqual(ok(providerTx('DECLINED')));
    expect(gateway.getCalls).toBe(3);
    expect(sleep).toHaveBeenCalledTimes(2);
    expect(sleep).toHaveBeenCalledWith(500);
  });

  it('gives up after the maximum attempts and returns the last PENDING read', async () => {
    const gateway = new FakePaymentGateway();
    for (let i = 0; i < 4; i += 1)
      gateway.getResults.push(ok(providerTx('PENDING')));
    const sleep = jest.fn().mockResolvedValue(undefined);

    const result = await awaitFinalStatus(gateway, 'prov-1', options, sleep);

    expect(result).toEqual(ok(providerTx('PENDING')));
    expect(gateway.getCalls).toBe(4);
    expect(sleep).toHaveBeenCalledTimes(3);
  });

  it('propagates a gateway failure without further polling', async () => {
    const gateway = new FakePaymentGateway();
    const failure = { kind: 'AUTH' as const, message: 'bad key', messages: [] };
    gateway.getResults.push(err(failure), ok(providerTx('APPROVED')));

    const result = await awaitFinalStatus(
      gateway,
      'prov-1',
      options,
      jest.fn(),
    );

    expect(result).toEqual(err(failure));
    expect(gateway.getCalls).toBe(1);
  });
});
