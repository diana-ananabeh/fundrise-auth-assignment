
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';

import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';

import { Router, RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';

import { AuthService } from '../../../../core/auth/auth.service';
import { LanguageService } from '../../../../core/i18n/language.service';
import type { RegisterRequest } from '../../../../core/models/auth.models';
import { ToastService } from '../../../../core/toast/toast.service';

import {
  parseProblemDetails,
  applyFieldErrors,
} from '../../../../core/errors';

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
  private readonly auth = inject(AuthService);
  protected readonly i18n = inject(LanguageService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  readonly isSubmitting = signal(false);
  readonly apiError = signal('');

  readonly showPassword = signal(false);
  readonly showConfirmPassword = signal(false);

  // ==========================================
  // Registration Reactive Form
  // ==========================================

  readonly registerForm = this.fb.nonNullable.group(
    {
      fullName: [
        '',
        [
          notWhitespaceValidator,
          Validators.maxLength(150),
        ],
      ],

      email: [
        '',
        [
          notWhitespaceValidator,
          Validators.email,
          Validators.maxLength(256),
        ],
      ],

      phoneNumber: [
        '',
        [
          notWhitespaceValidator,
          Validators.pattern(PHONE_PATTERN),
        ],
      ],

      role: ['Backer' as 'Backer' | 'CampaignOwner'],

      password: [
        '',
        [
          notWhitespaceValidator,
          Validators.minLength(8),
          maxPasswordBytesValidator,
        ],
      ],

      confirmPassword: [
        '',
        [
          notWhitespaceValidator,
        ],
      ],
    },
    {
      validators: passwordsMatchValidator,
    }
  );

  constructor() {
    this.registerForm.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        if (!this.isSubmitting()) {
          this.apiError.set('');
        }
      });
  }

  // ==========================================
  // Input normalization
  // ==========================================

  normalizeField(field: 'email' | 'phoneNumber'): void {
    if (this.isSubmitting()) {
      return;
    }

    const control = this.registerForm.controls[field];
    const normalized = control.value.trim();

    // Do not revalidate an unchanged value or clear its server error.
    if (normalized !== control.value) {
      control.setValue(normalized);
    }
  }

  // ==========================================
  // Password visibility controls
  // ==========================================

  togglePassword(): void {
    if (this.isSubmitting()) {
      return;
    }

    this.showPassword.update(value => !value);
  }

  toggleConfirmPassword(): void {
    if (this.isSubmitting()) {
      return;
    }

    this.showConfirmPassword.update(value => !value);
  }

  // ==========================================
  // Field-level validation messages
  // ==========================================

  protected fieldError(field: RegisterField): string {
    const control = this.registerForm.controls[field];

    if (!control.touched && !control.dirty) {
      return '';
    }

    if (control.hasError('server')) {
      return control.getError('server');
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
        return 'Enter a valid Jordanian phone number using one of the accepted formats above.';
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

  // ==========================================
  // Registration API submission
  // ==========================================

  onSubmit(): void {
    if (this.isSubmitting()) {
      return;
    }

    this.registerForm.markAllAsTouched();
    this.apiError.set('');

    if (this.registerForm.invalid) {
      return;
    }

    const formValue = this.registerForm.getRawValue();

    const request: RegisterRequest = {
      fullName: formValue.fullName.trim(),
      email: formValue.email,
      phoneNumber: formValue.phoneNumber,
      password: formValue.password,
      role: formValue.role,
    };

    this.showPassword.set(false);
    this.showConfirmPassword.set(false);
    this.isSubmitting.set(true);

    this.auth
      .register(request)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isSubmitting.set(false))
      )
      .subscribe({
        next: () => {
          this.registerForm.reset();

          this.showPassword.set(false);
          this.showConfirmPassword.set(false);
          this.apiError.set('');

          this.toast.showSuccess(
            'Registration successful. Please sign in.'
          );

          void this.router.navigate(['/login']);
        },

        error: (error: unknown) => {
          this.handleRegistrationError(error);
        },
      });
  }

  // ==========================================
  // Registration API error handling
  // ==========================================

  private handleRegistrationError(error: unknown): void {
    if (!(error instanceof HttpErrorResponse)) {
      this.apiError.set(
        'An unexpected error occurred. Please try again.'
      );
      return;
    }

    if (error.status === 0) {
      this.apiError.set(
        'Unable to connect to the server. Please try again.'
      );
      return;
    }

    if (error.status >= 500 && error.status < 600) {
      this.apiError.set(
        'A server error occurred. Please try again later.'
      );
      return;
    }

    if (error.status === 409) {
      const emailControl = this.registerForm.controls.email;

      emailControl.setErrors({
        ...(emailControl.errors ?? {}),
        server: 'An account with this email already exists.',
      });

      emailControl.markAsTouched();

      // Display the duplicate email error only beneath
      // the email field instead of displaying it twice.
      this.apiError.set('');
      return;
    }

    const parsed = parseProblemDetails(error);

    if (error.status === 400) {
      applyFieldErrors(
        this.registerForm,
        parsed.fieldErrors
      );

      const entries = Object.entries(parsed.fieldErrors);
      const unmapped = entries.filter(([key]) =>
        !this.registerForm.get(key)?.hasError('server')
      );

      // Keep general or unmapped errors visible, but avoid repeating
      // a generic validation banner when every error is field-specific.
      this.apiError.set(
        entries.length === 0
          ? parsed.detail
          : unmapped.length > 0
            ? unmapped.flatMap(([, messages]) => messages).join(' ')
            : ''
      );
      return;
    }

    this.apiError.set(parsed.detail);
  }
}
