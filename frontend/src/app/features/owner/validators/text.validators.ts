import {
  AbstractControl,
  ValidationErrors,
  ValidatorFn,
} from '@angular/forms';

/**
 * Required text that ignores surrounding whitespace: null, undefined, empty
 * and whitespace-only values all fail with `{ required: true }`.
 * Shared by the owner forms (campaign form and reward tiers manager).
 */
export function noWhitespaceOnly(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const value = control.value;

    if (value == null) {
      return { required: true };
    }

    if (typeof value === 'string' && value.trim().length === 0) {
      return { required: true };
    }

    return null;
  };
}
