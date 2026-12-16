import { Money } from '../money/money';
import { calculateAmounts } from './calculate-amounts';

const money = (cents: number): Money => {
  const result = Money.fromCents(cents);
  if (!result.ok) throw new Error('bad fixture');
  return result.value;
};

const fees = { baseFee: money(300000), deliveryFee: money(800000) };

describe('calculateAmounts', () => {
  it('sums product amount, base fee and delivery fee', () => {
    const result = calculateAmounts({
      unitPrice: money(5000000),
      quantity: 2,
      ...fees,
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.product.cents).toBe(10000000);
    expect(result.value.baseFee.cents).toBe(300000);
    expect(result.value.deliveryFee.cents).toBe(800000);
    expect(result.value.total.cents).toBe(11100000);
  });

  it('always charges the base fee and delivery fee, even for a free product', () => {
    const result = calculateAmounts({
      unitPrice: Money.zero(),
      quantity: 1,
      ...fees,
    });

    expect(result.ok && result.value.total.cents).toBe(1100000);
  });

  it.each([0, -1, 2.5])('rejects quantity %p', (quantity) => {
    expect(
      calculateAmounts({ unitPrice: money(100), quantity, ...fees }),
    ).toMatchObject({ ok: false, error: { code: 'INVALID_QUANTITY' } });
  });

  it('propagates overflow errors instead of throwing', () => {
    const huge = money(Number.MAX_SAFE_INTEGER);

    expect(
      calculateAmounts({ unitPrice: huge, quantity: 2, ...fees }),
    ).toMatchObject({ ok: false, error: { code: 'INVALID_MONEY' } });
  });
});
