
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
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  readonly isSubmitting = signal(false);
  readonly apiError = signal('');

  // ==========================================
  // Registration Reactive Form
  // ==========================================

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
      email: formValue.email.trim(),
      phoneNumber: formValue.phoneNumber.trim(),
      password: formValue.password,
    };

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
    const parsed = parseProblemDetails(error);

    applyFieldErrors(
      this.registerForm,
      parsed.fieldErrors
    );

    if (error instanceof HttpErrorResponse) {
      switch (error.status) {
        case 0:
          this.apiError.set(
            'Unable to connect to the server. Please try again.'
          );
          return;

        case 400:
          this.apiError.set(parsed.detail);
          return;

        case 409:
          this.registerForm.controls.email.setErrors({
            ...(this.registerForm.controls.email.errors ?? {}),
            server: 'An account with this email already exists.',
          });

          this.registerForm.controls.email.markAsTouched();

          this.apiError.set(
            'An account with this email already exists.'
          );
          return;

        case 500:
          this.apiError.set(
            'A server error occurred. Please try again later.'
          );
          return;

        default:
          this.apiError.set(parsed.detail);
          return;
      }
    }

    this.apiError.set(parsed.detail);
  }
}
