import { buildPricingConfig } from './pricing.config';

describe('buildPricingConfig', () => {
  it('turns env cents into Money and keeps the quantity limit', () => {
    const config = buildPricingConfig({
      BASE_FEE_CENTS: 300000,
      DELIVERY_FEE_CENTS: 800000,
      MAX_ORDER_QUANTITY: 10,
    });

    expect(config.baseFee.cents).toBe(300000);
    expect(config.deliveryFee.cents).toBe(800000);
    expect(config.maxQuantityPerOrder).toBe(10);
  });

  it('fails fast on an invalid fee', () => {
    expect(() =>
      buildPricingConfig({
        BASE_FEE_CENTS: -1,
        DELIVERY_FEE_CENTS: 1,
        MAX_ORDER_QUANTITY: 1,
      }),
    ).toThrow(/BASE_FEE_CENTS/);
  });
});
