import { Money } from './money';

const unwrap = (money: ReturnType<typeof Money.fromCents>): Money => {
  if (!money.ok) throw new Error(money.error.message);
  return money.value;
};

describe('Money', () => {
  it('creates from a non-negative integer amount of cents', () => {
    expect(unwrap(Money.fromCents(150000)).cents).toBe(150000);
    expect(unwrap(Money.fromCents(0)).cents).toBe(0);
  });

  it.each([
    -1,
    1.5,
    Number.NaN,
    Number.POSITIVE_INFINITY,
    Number.MAX_SAFE_INTEGER + 1,
  ])('rejects %p as an invalid amount', (value) => {
    expect(Money.fromCents(value)).toMatchObject({
      ok: false,
      error: { code: 'INVALID_MONEY' },
    });
  });

  it('adds two amounts', () => {
    const sum = unwrap(Money.fromCents(100)).add(unwrap(Money.fromCents(250)));

    expect(sum.ok && sum.value.cents).toBe(350);
  });

  it('fails to add when the result is not a safe integer', () => {
    const big = unwrap(Money.fromCents(Number.MAX_SAFE_INTEGER));
    const result = big.add(unwrap(Money.fromCents(1)));

    expect(result).toMatchObject({
      ok: false,
      error: { code: 'INVALID_MONEY' },
    });
  });

  it('multiplies by a positive integer quantity', () => {
    const total = unwrap(Money.fromCents(1999)).multiply(3);

    expect(total.ok && total.value.cents).toBe(5997);
  });

  it.each([0, -2, 1.5])('rejects %p as a quantity', (quantity) => {
    expect(unwrap(Money.fromCents(100)).multiply(quantity)).toMatchObject({
      ok: false,
      error: { code: 'INVALID_QUANTITY' },
    });
  });

  it('compares by value', () => {
    expect(unwrap(Money.fromCents(5)).equals(unwrap(Money.fromCents(5)))).toBe(
      true,
    );
    expect(unwrap(Money.fromCents(5)).equals(unwrap(Money.fromCents(6)))).toBe(
      false,
    );
  });

  it('exposes a zero constant', () => {
    expect(Money.zero().cents).toBe(0);
  });
});
