import { domainError } from '../../domain/shared/domain-error';
import {
  applicationError,
  fromDomainError,
  fromGatewayError,
} from './application-error';

describe('application errors', () => {
  it('builds an error with code and message', () => {
    expect(applicationError('STOCK_INSUFFICIENT', 'no stock')).toEqual({
      code: 'STOCK_INSUFFICIENT',
      message: 'no stock',
    });
  });

  it.each([
    ['INVALID_QUANTITY', 'INVALID_QUANTITY'],
    ['INVALID_MONEY', 'INVALID_AMOUNT'],
    ['INVALID_TRANSITION', 'INVALID_STATE'],
  ] as const)('maps domain error %s to %s', (domainCode, appCode) => {
    expect(fromDomainError(domainError(domainCode, 'msg'))).toEqual({
      code: appCode,
      message: 'msg',
    });
  });
});

describe('gateway error mapping', () => {
  it('maps a provider validation rejection to PAYMENT_REJECTED with its messages', () => {
    expect(
      fromGatewayError({
        kind: 'VALIDATION',
        message: 'rejected',
        messages: ['La firma es inválida'],
      }),
    ).toEqual({ code: 'PAYMENT_REJECTED', message: 'La firma es inválida' });
  });

  it('falls back to the generic message when the provider gives none', () => {
    expect(
      fromGatewayError({
        kind: 'VALIDATION',
        message: 'rejected',
        messages: [],
      }),
    ).toEqual({
      code: 'PAYMENT_REJECTED',
      message: 'rejected',
    });
  });

  it.each(['AUTH', 'NOT_FOUND', 'UNAVAILABLE'] as const)(
    'maps %s to PAYMENT_PROVIDER_UNAVAILABLE',
    (kind) => {
      expect(
        fromGatewayError({ kind, message: 'boom', messages: [] }).code,
      ).toBe('PAYMENT_PROVIDER_UNAVAILABLE');
    },
  );
});
