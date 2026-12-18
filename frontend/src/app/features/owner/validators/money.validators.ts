import {
  AbstractControl,
  ValidationErrors,
  ValidatorFn,
} from '@angular/forms';

/** Decimal money text: digits with an optional fraction. No sign, no exponent. */
export const MONEY_PATTERN = /^\d+(\.\d+)?$/;

/**
 * Matches the backend decimal(18, 2) columns: at most 16 integer digits and
 * 2 effective decimal places (trailing zeros ignored). The check runs on the
 * raw string, never on a JavaScript number, so large values stay exact.
 */
export function monetaryPrecisionValidator(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const value = control.value;

    if (value === null || value === undefined || value === '') {
      return null;
    }

    const raw = String(value).trim();

    // Whitespace-only input is reported by the required validator.
    if (raw === '') {
      return null;
    }

    if (!MONEY_PATTERN.test(raw)) {
      return { monetary: true };
    }

    const [intPart, fracPart = ''] = raw.split('.');
    const effectiveFractionDigits = fracPart.replace(/0+$/, '').length;
    const integerDigits = intPart.replace(/^0+(?=\d)/, '').length;

    if (effectiveFractionDigits > 2 || integerDigits > 16) {
      return { monetary: true };
    }

    return null;
  };
}

/** The amount must be greater than zero (checked on the string, not a number). */
export function positiveMoneyValidator(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const value = control.value;

    if (value === null || value === undefined || value === '') {
      return null;
    }

    const raw = String(value).trim();

    // Malformed values are reported by monetaryPrecisionValidator.
    if (!MONEY_PATTERN.test(raw)) {
      return null;
    }

    return /[1-9]/.test(raw) ? null : { min: { min: 0.01, actual: raw } };
  };
}

/**
 * The API returns money as a JSON number. Convert it to plain decimal text for
 * a form control, without exponent notation.
 */
export function moneyToString(amount: number | string | null | undefined): string {
  if (amount === null || amount === undefined) {
    return '';
  }

  if (typeof amount === 'string') {
    return amount.trim();
  }

  if (!Number.isFinite(amount)) {
    return '';
  }

  const text = String(amount);

  return /e/i.test(text)
    ? amount.toLocaleString('en-US', {
        useGrouping: false,
        maximumFractionDigits: 2,
      })
    : text;
}

/**
 * Format decimal text as US dollars without converting it to a JavaScript
 * number, so 16-digit amounts keep every digit: "1234.5" -> "$1,234.50".
 * Returns an empty string for text that is not a plain decimal.
 */
export function formatMoneyUsd(amount: string): string {
  const raw = amount.trim();

  if (!MONEY_PATTERN.test(raw)) {
    return '';
  }

  const [intPart, fracPart = ''] = raw.split('.');
  const integer = intPart.replace(/^0+(?=\d)/, '');
  const grouped = integer.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const fraction = fracPart.replace(/0+$/, '').padEnd(2, '0');

  return `$${grouped}.${fraction}`;
}
