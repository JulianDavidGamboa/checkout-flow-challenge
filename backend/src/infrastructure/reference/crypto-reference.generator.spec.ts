import { CryptoReferenceGenerator } from './crypto-reference.generator';

describe('CryptoReferenceGenerator', () => {
  it('generates prefixed, url-safe references', () => {
    expect(new CryptoReferenceGenerator().generate()).toMatch(
      /^TXN-[0-9A-F]{16}$/,
    );
  });

  it('does not repeat across calls', () => {
    const generator = new CryptoReferenceGenerator();
    const refs = new Set(
      Array.from({ length: 200 }, () => generator.generate()),
    );

    expect(refs.size).toBe(200);
  });
});
