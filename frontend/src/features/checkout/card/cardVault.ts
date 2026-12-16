/**
 * Holds the card between the form and the payment call. Deliberately outside Redux and any
 * storage: it lives in this module's memory only, so a refresh, a crash report or a devtools
 * state dump can never contain it. The card is handed over once and then forgotten.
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
  /** Returns the card and forgets it. */
  take(): CardDetails | null {
    const card = held;
    held = null;
    return card;
  },
  clear(): void {
    held = null;
  },
};
