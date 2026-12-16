import type { MessageKey } from '../../../shared/i18n/es';
import type { DeliveryDraft } from '../checkoutSlice';

export type DeliveryErrors = Partial<Record<keyof DeliveryDraft, MessageKey>>;

export const emptyDelivery: DeliveryDraft = {
  fullName: '',
  email: '',
  phone: '',
  address: '',
  city: '',
  region: '',
  notes: '',
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CO_MOBILE = /^3\d{9}$/;

function lengthRule(
  value: string,
  min: number,
  max: number,
  required: MessageKey,
  range: MessageKey,
): MessageKey | undefined {
  const text = value.trim();
  if (text === '') return required;
  if (text.length < min || text.length > max) return range;
  return undefined;
}

/** Same limits as the server's DTOs, so a form that passes here is not rejected there. */
export function validateDelivery(draft: DeliveryDraft): DeliveryErrors {
  const errors: DeliveryErrors = {
    fullName: lengthRule(
      draft.fullName,
      2,
      100,
      'Enter your full name',
      'The name must have 2 to 100 characters',
    ),
    address: lengthRule(
      draft.address,
      5,
      200,
      'Enter the delivery address',
      'The address must have 5 to 200 characters',
    ),
    city: lengthRule(
      draft.city,
      2,
      100,
      'Enter the city',
      'The city must have 2 to 100 characters',
    ),
    region: lengthRule(
      draft.region,
      2,
      100,
      'Enter the department or region',
      'The region must have 2 to 100 characters',
    ),
  };

  const email = draft.email.trim();
  if (email === '') errors.email = 'Enter your email';
  else if (email.length > 254 || !EMAIL.test(email)) errors.email = 'Enter a valid email';

  const phone = draft.phone.trim();
  if (phone === '') errors.phone = 'Enter your phone number';
  else if (!CO_MOBILE.test(phone)) errors.phone = 'Enter a 10 digit mobile number starting with 3';

  if (draft.notes.length > 300) errors.notes = 'Notes can have up to 300 characters';

  return Object.fromEntries(
    Object.entries(errors).filter(([, message]) => message),
  ) as DeliveryErrors;
}

export function hasErrors(errors: DeliveryErrors): boolean {
  return Object.keys(errors).length > 0;
}
