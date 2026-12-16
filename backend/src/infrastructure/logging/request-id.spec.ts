import { resolveRequestId } from './request-id';

describe('resolveRequestId', () => {
  it('keeps a well-formed id sent by the caller', () => {
    expect(resolveRequestId('trace-abc_123.45')).toBe('trace-abc_123.45');
  });

  it('generates a UUID when the header is missing', () => {
    expect(resolveRequestId(undefined)).toMatch(/^[0-9a-f-]{36}$/);
  });

  it.each([
    ['too short', 'abc'],
    ['too long', 'a'.repeat(65)],
    ['a newline (log injection)', 'abcdefgh\n{"level":"fatal"}'],
    ['spaces', 'abcd efgh'],
  ])('replaces an id that is %s', (_label, value) => {
    const id = resolveRequestId(value);
    expect(id).not.toBe(value);
    expect(id).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('uses the first value when the header is repeated', () => {
    expect(resolveRequestId(['first-id-1234', 'second-id-5678'])).toBe(
      'first-id-1234',
    );
  });
});
