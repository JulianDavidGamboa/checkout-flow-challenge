import {
  detectBrand,
  formatCardNumber,
  formatExpiry,
  isLuhnValid,
  validateCardNumber,
  validateCvc,
  validateExpiry,
  validateHolder,
} from './cardValidation';

describe('detectBrand', () => {
  it.each([
    ['4242424242424242', 'VISA'],
    ['4', 'VISA'],
    ['5105105105105100', 'MASTERCARD'],
    ['5555555555554444', 'MASTERCARD'],
    ['51', 'MASTERCARD'],
    ['2221000000000009', 'MASTERCARD'],
    ['2720990000000007', 'MASTERCARD'],
    ['2720', 'MASTERCARD'],
  ])('%s is %s', (digits, brand) => {
    expect(detectBrand(digits)).toBe(brand);
  });

  it.each(['', '3', '56', '50', '2220', '2721', '6011000000000004'])(
    '%j is not recognised',
    (digits) => {
      expect(detectBrand(digits)).toBeNull();
    },
  );
});

describe('isLuhnValid', () => {
  it('accepts the sandbox cards', () => {
    expect(isLuhnValid('4242424242424242')).toBe(true);
    expect(isLuhnValid('4111111111111111')).toBe(true);
  });

  it('rejects a number with one digit changed', () => {
    expect(isLuhnValid('4242424242424241')).toBe(false);
  });
});

describe('formatCardNumber', () => {
  it('keeps only digits, grouped by four', () => {
    expect(formatCardNumber('4242-4242 4242abc4242')).toBe('4242 4242 4242 4242');
    expect(formatCardNumber('42424')).toBe('4242 4');
  });

  it('stops at 19 digits', () => {
    expect(formatCardNumber('1'.repeat(30)).replace(/ /g, '')).toHaveLength(19);
  });
});

describe('validateCardNumber', () => {
  it('accepts a valid number typed with spaces', () => {
    expect(validateCardNumber('4242 4242 4242 4242')).toBeNull();
  });

  it('asks for the number when empty', () => {
    expect(validateCardNumber('')).toBe('Enter the card number');
  });

  it('says the number is incomplete when it is too short', () => {
    expect(validateCardNumber('4242 4242')).toBe('The card number is incomplete');
  });

  it('says the number is invalid when the checksum fails', () => {
    expect(validateCardNumber('4242 4242 4242 4241')).toBe('The card number is not valid');
  });
});

describe('formatExpiry', () => {
  it('inserts the slash once two digits are typed', () => {
    expect(formatExpiry('1')).toBe('1');
    expect(formatExpiry('12')).toBe('12/');
    expect(formatExpiry('123')).toBe('12/3');
    expect(formatExpiry('1230')).toBe('12/30');
  });

  it('ignores non digits and extra digits', () => {
    expect(formatExpiry('12/30999')).toBe('12/30');
  });

  it('lets the customer delete back past the slash', () => {
    expect(formatExpiry('12/', { deleting: true })).toBe('12');
  });

  it('turns a first digit above 1 into a zero padded month', () => {
    expect(formatExpiry('4')).toBe('04/');
  });
});

describe('validateExpiry', () => {
  const now = new Date(2026, 11, 15); // December 2026

  it('accepts the current month (valid through its last day)', () => {
    expect(validateExpiry('12/26', now)).toBeNull();
  });

  it('accepts a later date', () => {
    expect(validateExpiry('01/27', now)).toBeNull();
  });

  it('rejects a past month', () => {
    expect(validateExpiry('11/26', now)).toBe('The card has expired');
  });

  it('rejects a past year', () => {
    expect(validateExpiry('12/25', now)).toBe('The card has expired');
  });

  it('rejects a month that does not exist', () => {
    expect(validateExpiry('13/30', now)).toBe('Enter a valid month (01-12)');
    expect(validateExpiry('00/30', now)).toBe('Enter a valid month (01-12)');
  });

  it('asks for the date when empty or incomplete', () => {
    expect(validateExpiry('', now)).toBe('Enter the expiry date');
    expect(validateExpiry('12/', now)).toBe('Enter the expiry as MM/YY');
  });
});

describe('validateCvc', () => {
  it('accepts three digits', () => {
    expect(validateCvc('123')).toBeNull();
  });

  it('asks for it when empty', () => {
    expect(validateCvc('')).toBe('Enter the security code');
  });

  it('requires exactly three digits', () => {
    expect(validateCvc('12')).toBe('The security code has 3 digits');
    expect(validateCvc('12a')).toBe('The security code has 3 digits');
  });
});

describe('validateHolder', () => {
  it('accepts a name', () => {
    expect(validateHolder('Ana Pérez')).toBeNull();
  });

  it('asks for it when empty or blank', () => {
    expect(validateHolder('')).toBe('Enter the name on the card');
    expect(validateHolder('   ')).toBe('Enter the name on the card');
  });

  it('rejects one letter and over fifty', () => {
    expect(validateHolder('A')).toBe('The name must have 2 to 50 characters');
    expect(validateHolder('A'.repeat(51))).toBe('The name must have 2 to 50 characters');
  });
});
