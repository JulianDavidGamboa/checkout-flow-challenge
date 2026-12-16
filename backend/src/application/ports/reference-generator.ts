export interface ReferenceGenerator {
  /** Returns a unique, non-guessable business reference for a transaction. */
  generate(): string;
}

export const REFERENCE_GENERATOR = Symbol('ReferenceGenerator');
