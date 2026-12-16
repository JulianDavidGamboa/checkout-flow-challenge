import { ApiError } from '../shared/api/http';
import type { AcceptanceApi } from '../features/payment/api/acceptanceApi';
import type { CardTokenApi } from '../features/payment/api/cardTokenApi';
import type { AcceptanceTokens } from '../features/payment/types';
import type { CardDetails } from '../features/checkout/card/cardVault';

export function makeAcceptance(n = 1): AcceptanceTokens {
  return {
    acceptanceToken: { token: `acc_${n}`, permalink: 'https://docs.test/terms.pdf' },
    personalDataAuth: { token: `pda_${n}`, permalink: 'https://docs.test/data.pdf' },
  };
}

/** Queue an AcceptanceTokens (success) or an Error per call; the last outcome repeats. */
export class FakeAcceptanceApi implements AcceptanceApi {
  outcomes: Array<AcceptanceTokens | Error> = [];
  calls = 0;

  get(): Promise<AcceptanceTokens> {
    this.calls += 1;
    const next = this.outcomes.length > 1 ? this.outcomes.shift() : this.outcomes[0];
    if (next === undefined) return Promise.resolve(makeAcceptance(this.calls));
    return next instanceof Error ? Promise.reject(next) : Promise.resolve(next);
  }
}

/** Queue a token id (success) or an Error per call; the last outcome repeats. */
export class FakeCardTokenApi implements CardTokenApi {
  outcomes: Array<string | Error> = [];
  cards: CardDetails[] = [];

  tokenize(card: CardDetails): Promise<string> {
    this.cards.push(card);
    const next = this.outcomes.length > 1 ? this.outcomes.shift() : this.outcomes[0];
    if (next === undefined) return Promise.resolve(`tok_${this.cards.length}`);
    return next instanceof Error ? Promise.reject(next) : Promise.resolve(next);
  }
}

export const cardRejected = () =>
  new ApiError(
    422,
    'We could not verify this card. Check the details and try again.',
    'CARD_REJECTED',
  );
