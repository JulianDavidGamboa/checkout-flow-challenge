import { formatMoney } from './money';

describe('formatMoney', () => {
  it('formats COP cents as whole pesos with the Colombian separators', () => {
    expect(formatMoney(18990000, 'COP')).toMatch(/\$\s?189\.900$/);
  });

  it('formats a small amount', () => {
    expect(formatMoney(150000, 'COP')).toMatch(/\$\s?1\.500$/);
  });

  it('formats zero', () => {
    expect(formatMoney(0, 'COP')).toMatch(/\$\s?0$/);
  });

  it('keeps cents when the amount is not a whole peso', () => {
    expect(formatMoney(150050, 'COP')).toMatch(/1\.500,50$/);
  });

  it('handles values past the 32-bit range without rounding', () => {
    expect(formatMoney(12999000000, 'COP')).toMatch(/129\.990\.000$/);
  });
});
