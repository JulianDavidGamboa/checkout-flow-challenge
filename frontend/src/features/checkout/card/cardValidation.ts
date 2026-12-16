import type { MessageKey } from '../../../shared/i18n/es';

/**
 * Pure card rules. Nothing here stores or logs a value: callers keep card data in component
 * state only (never Redux, localStorage or logs).
 */
export type CardBrand = 'VISA' | 'MASTERCARD';

const MAX_PAN_DIGITS = 19;
const MIN_PAN_DIGITS = 13;
const KNOWN_BRAND_PAN_DIGITS = 16;

const onlyDigits = (value: string): string => value.replace(/\D/g, '');

export function detectBrand(digits: string): CardBrand | null {
  const pan = onlyDigits(digits);
  if (pan.startsWith('4')) return 'VISA';
  if (pan.length >= 2) {
    const twoDigits = Number(pan.slice(0, 2));
    if (twoDigits >= 51 && twoDigits <= 55) return 'MASTERCARD';
  }
  if (pan.length >= 4) {
    const fourDigits = Number(pan.slice(0, 4));
    if (fourDigits >= 2221 && fourDigits <= 2720) return 'MASTERCARD';
  }
  return null;
}

export function isLuhnValid(digits: string): boolean {
  const pan = onlyDigits(digits);
  let sum = 0;
  let double = false;
  for (let i = pan.length - 1; i >= 0; i -= 1) {
    let digit = Number(pan[i]);
    if (double) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    double = !double;
  }
  return pan.length > 0 && sum % 10 === 0;
}

export function formatCardNumber(value: string): string {
  const pan = onlyDigits(value).slice(0, MAX_PAN_DIGITS);
  return pan.replace(/(.{4})(?=.)/g, '$1 ');
}

export function formatExpiry(value: string, options: { deleting?: boolean } = {}): string {
  let digits = onlyDigits(value).slice(0, 4);
  if (options.deleting) {
    return digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
  }
  // A first digit above 1 can only be a single digit month: 4 means 04.
  if (digits.length === 1 && Number(digits) > 1) digits = `0${digits}`;
  return digits.length >= 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
}

export function validateCardNumber(value: string): MessageKey | null {
  const pan = onlyDigits(value);
  if (pan.length === 0) return 'Enter the card number';
  const minimum = detectBrand(pan) ? KNOWN_BRAND_PAN_DIGITS : MIN_PAN_DIGITS;
  if (pan.length < minimum) return 'The card number is incomplete';
  if (!isLuhnValid(pan)) return 'The card number is not valid';
  return null;
}

/** A card is valid through the last day of its expiry month. */
export function validateExpiry(value: string, now: Date = new Date()): MessageKey | null {
  if (value.trim() === '') return 'Enter the expiry date';
  const match = /^(\d{2})\/(\d{2})$/.exec(value);
  if (!match) return 'Enter the expiry as MM/YY';
  const month = Number(match[1]);
  const year = 2000 + Number(match[2]);
  if (month < 1 || month > 12) return 'Enter a valid month (01-12)';
  const firstInstantAfterExpiry = new Date(year, month, 1);
  const startOfThisMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  if (firstInstantAfterExpiry <= startOfThisMonth) return 'The card has expired';
  return null;
}

export function validateCvc(value: string): MessageKey | null {
  if (value === '') return 'Enter the security code';
  if (!/^\d{3}$/.test(value)) return 'The security code has 3 digits';
  return null;
}

export function validateHolder(value: string): MessageKey | null {
  const name = value.trim();
  if (name === '') return 'Enter the name on the card';
  if (name.length < 2 || name.length > 50) return 'The name must have 2 to 50 characters';
  return null;
}
