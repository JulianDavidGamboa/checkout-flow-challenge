import { domainError } from '../../domain/shared/domain-error';
import { applicationError, fromDomainError } from './application-error';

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
