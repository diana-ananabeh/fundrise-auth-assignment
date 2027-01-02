import {
  Component,
  DestroyRef,
  inject,
  signal
} from '@angular/core';

import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import {
  FormBuilder,
  ReactiveFormsModule,
  Validators
} from '@angular/forms';

import {
  ActivatedRoute,
  Router,
  RouterLink
} from '@angular/router';

import { finalize } from 'rxjs';

import { AuthService } from '../../../../core/auth/auth.service';
import { LanguageService } from '../../../../core/i18n/language.service';
import type { ProblemDetails } from '../../../../core/models/problem-details';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    RouterLink
  ],
  templateUrl: './login.html',
  styleUrl: './login.css'
})
export class Login {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  protected readonly i18n = inject(LanguageService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  readonly isLoading = signal(false);
  readonly errorMessage = signal('');
  readonly showPassword = signal(false);

  readonly loginForm = this.fb.nonNullable.group({
    email: [
      '',
      [
        Validators.required,
        Validators.email,
        Validators.maxLength(256)
      ]
    ],
    password: [
      '',
      [
        Validators.required,
        control =>
          new TextEncoder().encode(control.value ?? '').length > 72
            ? { maxBytes: true }
            : null
      ]
    ]
  });

  togglePassword(): void {
    this.showPassword.update(value => !value);
  }

  onSubmit(): void {
    if (this.isLoading()) {
      return;
    }

    this.errorMessage.set('');

    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      return;
    }

    this.isLoading.set(true);

    const request = this.loginForm.getRawValue();

    this.auth.login({
      email: request.email.trim(),
      password: request.password
    })
    .pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.isLoading.set(false))
    )
    .subscribe({
      next: () => {
        this.auth.checkExpiry();

        if (!this.auth.isLoggedIn()) {
          this.errorMessage.set(
            'Unable to establish a valid session.'
          );
          return;
        }

        this.loginForm.controls.password.reset();
        this.showPassword.set(false);

        const returnUrl = this.route.snapshot.queryParamMap
          .get('returnUrl');

        void this.router.navigateByUrl(
          this.getDestination(returnUrl)
        );
      },

      error: (error: HttpErrorResponse) => {
        this.errorMessage.set(
          this.getErrorMessage(error)
        );
      }
    });
  }

  /**
   * Admin always lands on /admin/dashboard, except when the safe returnUrl
   * points into the admin area (/admin/... or /reports/...), so a 401 on an
   * admin page still brings the Admin back to that page. Every other role
   * goes to the safe returnUrl or /campaigns.
   */
  private getDestination(returnUrl: string | null): string {
    const safeReturnUrl = this.getSafeReturnUrl(returnUrl);

    if (this.auth.role() === 'Admin') {
      return safeReturnUrl && this.isAdminArea(safeReturnUrl)
        ? safeReturnUrl
        : '/admin/dashboard';
    }

    return safeReturnUrl ?? '/my-pledges';
  }

  private isAdminArea(safeReturnUrl: string): boolean {
    const firstSegment = this.router
      .parseUrl(safeReturnUrl)
      .root.children['primary']?.segments[0]?.path.toLowerCase();

    return firstSegment === 'admin' || firstSegment === 'reports';
  }

  private getSafeReturnUrl(
    returnUrl: string | null
  ): string | null {
    if (
      !returnUrl ||
      !returnUrl.startsWith('/') ||
      returnUrl.startsWith('//') ||
      returnUrl.includes('\\') ||
      /[\u0000-\u001f\u007f]/.test(returnUrl)
    ) {
      return null;
    }

    try {
      const path = returnUrl.split(/[?#]/, 1)[0];
      const decodedPath = decodeURIComponent(path);

      if (
        decodedPath.startsWith('//') ||
        decodedPath.includes('\\') ||
        /[\u0000-\u0020\u007f]/.test(decodedPath) ||
        /%[0-9a-f]{2}/i.test(decodedPath)
      ) {
        return null;
      }

      const tree = this.router.parseUrl(returnUrl);

      const primary = tree.root.children['primary'];

      const segments = primary?.segments ?? [];

      if (
        segments.some(segment =>
          segment.path === '.' ||
          segment.path === '..' ||
          segment.path.includes('/') ||
          segment.path.includes('\\')
        )
      ) {
        return null;
      }

      const firstSegment = segments[0]?.path.toLowerCase();

      if (
        firstSegment === 'login' ||
        firstSegment === 'register'
      ) {
        return null;
      }

      return returnUrl;
    } catch {
      return null;
    }
  }

  private getErrorMessage(
    error: HttpErrorResponse
  ): string {
    const problem = error.error as ProblemDetails | null;

    if (error.status === 0) {
      return 'Unable to connect to the server. Please try again.';
    }

    if (error.status >= 500) {
      return 'A server error occurred. Please try again later.';
    }

    if (
      typeof problem?.detail === 'string' &&
      problem.detail.trim()
    ) {
      return problem.detail;
    }

    if (
      problem?.errors &&
      typeof problem.errors === 'object'
    ) {
      const messages = Object.values(problem.errors)
        .flat()
        .filter(message =>
          typeof message === 'string' &&
          message.trim().length > 0
        );

      if (messages.length > 0) {
        return messages.join(' ');
      }
    }

    if (error.status === 401) {
      return 'Invalid email or password.';
    }

    if (error.status === 403) {
      return 'Your account is not allowed to sign in.';
    }

    return 'Login failed. Please try again.';
  }
}