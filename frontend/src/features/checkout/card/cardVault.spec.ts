import { cardVault } from './cardVault';

const card = {
  number: '4242424242424242',
  cvc: '123',
  expMonth: '12',
  expYear: '30',
  holder: 'ANA',
};

describe('cardVault', () => {
  afterEach(() => cardVault.clear());

  it('holds the card in memory and lets it be read again for a retry', () => {
    cardVault.put(card);

    expect(cardVault.peek()).toEqual(card);
    expect(cardVault.peek()).toEqual(card);
  });

  it('can be cleared', () => {
    cardVault.put(card);
    cardVault.clear();

    expect(cardVault.peek()).toBeNull();
    expect(cardVault.has()).toBe(false);
  });

  it('never writes to browser storage', () => {
    cardVault.put(card);

    expect(JSON.stringify({ ...localStorage })).not.toContain('4242');
    expect(JSON.stringify({ ...sessionStorage })).not.toContain('4242');
  });

  it('can tell whether a card is waiting without exposing it', () => {
    expect(cardVault.has()).toBe(false);
    cardVault.put(card);
    expect(cardVault.has()).toBe(true);
  });
});
