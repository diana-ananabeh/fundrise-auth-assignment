
import {
  ChangeDetectionStrategy,
  Component,
  inject,
} from '@angular/core';

import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';

import { RouterLink } from '@angular/router';

const PHONE_PATTERN =
  /^(?:07[0-9]{8}|\+9627[0-9]{8}|07[0-9]-[0-9]{3}-[0-9]{4})(?![\s\S])/;

function notWhitespaceValidator(
  control: AbstractControl
): ValidationErrors | null {
  const value = control.value ?? '';

  return value.trim().length === 0
    ? { required: true }
    : null;
}

function maxPasswordBytesValidator(
  control: AbstractControl
): ValidationErrors | null {
  const value = control.value ?? '';
  const byteLength = new TextEncoder().encode(value).length;

  return byteLength > 72
    ? { maxBytes: true }
    : null;
}

function passwordsMatchValidator(
  control: AbstractControl
): ValidationErrors | null {
  const password = control.get('password')?.value;
  const confirmPassword =
    control.get('confirmPassword')?.value;

  if (!password || !confirmPassword) {
    return null;
  }

  return password === confirmPassword
    ? null
    : { passwordMismatch: true };
}

type RegisterField =
  | 'fullName'
  | 'email'
  | 'phoneNumber'
  | 'password'
  | 'confirmPassword';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    RouterLink,
  ],
  templateUrl: './register.html',
  styleUrl: './register.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Register {
  private readonly fb = inject(FormBuilder);

  readonly registerForm = this.fb.nonNullable.group(
    {
      fullName: [
        '',
        [
          Validators.required,
          notWhitespaceValidator,
          Validators.maxLength(150),
        ],
      ],

      email: [
        '',
        [
          Validators.required,
          notWhitespaceValidator,
          Validators.email,
          Validators.maxLength(256),
        ],
      ],

      phoneNumber: [
        '',
        [
          Validators.required,
          notWhitespaceValidator,
          Validators.pattern(PHONE_PATTERN),
        ],
      ],

      password: [
        '',
        [
          Validators.required,
          notWhitespaceValidator,
          Validators.minLength(8),
          maxPasswordBytesValidator,
        ],
      ],

      confirmPassword: [
        '',
        [
          Validators.required,
          notWhitespaceValidator,
        ],
      ],
    },
    {
      validators: passwordsMatchValidator,
    }
  );

  protected fieldError(field: RegisterField): string {
    const control = this.registerForm.controls[field];

    if (!control.touched && !control.dirty) {
      return '';
    }

    if (control.hasError('required')) {
      const messages: Record<RegisterField, string> = {
        fullName: 'Full name is required.',
        email: 'Email address is required.',
        phoneNumber: 'Phone number is required.',
        password: 'Password is required.',
        confirmPassword: 'Please confirm your password.',
      };

      return messages[field];
    }

    if (field === 'fullName') {
      if (control.hasError('maxlength')) {
        return 'Full name must not exceed 150 characters.';
      }
    }

    if (field === 'email') {
      if (control.hasError('maxlength')) {
        return 'Email must not exceed 256 characters.';
      }

      if (control.hasError('email')) {
        return 'Please enter a valid email address.';
      }
    }

    if (field === 'phoneNumber') {
      if (control.hasError('pattern')) {
        return 'Invalid phone number format.';
      }
    }

    if (field === 'password') {
      if (control.hasError('minlength')) {
        return 'Password must contain at least 8 characters.';
      }

      if (control.hasError('maxBytes')) {
        return 'Password must not exceed 72 UTF-8 bytes.';
      }
    }

    if (
      field === 'confirmPassword' &&
      this.registerForm.hasError('passwordMismatch')
    ) {
      return 'Passwords do not match.';
    }

    return '';
  }

  onSubmit(): void {
    this.registerForm.markAllAsTouched();

    if (this.registerForm.invalid) {
      return;
    }

    // API integration will be implemented in Commit 3.
  }
}
