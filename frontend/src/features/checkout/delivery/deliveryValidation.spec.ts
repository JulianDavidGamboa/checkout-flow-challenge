import { emptyDelivery, hasErrors, validateDelivery } from './deliveryValidation';

const valid = {
  fullName: 'Ana Perez',
  email: 'ana@example.com',
  phone: '3001234567',
  address: 'Calle 10 # 20-30',
  city: 'Bogota',
  region: 'Cundinamarca',
  notes: '',
};

describe('validateDelivery', () => {
  it('accepts a complete form, notes optional', () => {
    const errors = validateDelivery(valid);

    expect(hasErrors(errors)).toBe(false);
  });

  it('asks for every required field when empty', () => {
    const errors = validateDelivery(emptyDelivery);

    expect(errors).toEqual({
      fullName: 'Enter your full name',
      email: 'Enter your email',
      phone: 'Enter your phone number',
      address: 'Enter the delivery address',
      city: 'Enter the city',
      region: 'Enter the department or region',
    });
  });

  it('trims before judging', () => {
    expect(validateDelivery({ ...valid, fullName: '   ' }).fullName).toBe('Enter your full name');
  });

  it.each(['not-an-email', 'a@b', '@example.com', 'a b@example.com'])(
    'rejects the email %j',
    (email) => {
      expect(validateDelivery({ ...valid, email }).email).toBe('Enter a valid email');
    },
  );

  it.each(['300123456', '30012345678', '2001234567', '300 123 4567', '300123456a'])(
    'rejects the phone %j',
    (phone) => {
      expect(validateDelivery({ ...valid, phone }).phone).toBe(
        'Enter a 10 digit mobile number starting with 3',
      );
    },
  );

  it('applies the same length limits as the server', () => {
    expect(validateDelivery({ ...valid, fullName: 'A' }).fullName).toBe(
      'The name must have 2 to 100 characters',
    );
    expect(validateDelivery({ ...valid, address: 'Cl 1' }).address).toBe(
      'The address must have 5 to 200 characters',
    );
    expect(validateDelivery({ ...valid, city: 'B' }).city).toBe(
      'The city must have 2 to 100 characters',
    );
    expect(validateDelivery({ ...valid, region: 'C' }).region).toBe(
      'The region must have 2 to 100 characters',
    );
    expect(validateDelivery({ ...valid, notes: 'x'.repeat(301) }).notes).toBe(
      'Notes can have up to 300 characters',
    );
  });

  it('accepts the maximum lengths', () => {
    const errors = validateDelivery({
      ...valid,
      fullName: 'A'.repeat(100),
      address: 'A'.repeat(200),
      notes: 'x'.repeat(300),
    });

    expect(hasErrors(errors)).toBe(false);
  });
});
