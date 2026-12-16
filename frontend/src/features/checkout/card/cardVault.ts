/**
 * Holds the card between the form and the payment call. Deliberately outside Redux and any
 * storage: it lives in this module's memory only, so a refresh, a crash report or a devtools
 * state dump can never contain it. It is cleared when the payment settles or the customer leaves.
 */
export interface CardDetails {
  number: string;
  cvc: string;
  expMonth: string;
  expYear: string;
  holder: string;
}

let held: CardDetails | null = null;

export const cardVault = {
  put(card: CardDetails): void {
    held = card;
  },
  has(): boolean {
    return held !== null;
  },
  /**
   * Reads the card without forgetting it: a retryable failure needs a fresh card token, so the
   * card stays until the payment is settled or the customer leaves.
   */
  peek(): CardDetails | null {
    return held;
  },
  clear(): void {
    held = null;
  },
};
