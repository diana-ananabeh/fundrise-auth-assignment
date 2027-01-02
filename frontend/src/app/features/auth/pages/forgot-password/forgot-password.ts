import { Component, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { environment } from '../../../../../environments/environment';

@Component({
  selector: 'app-forgot-password',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <section class="container py-5" style="max-width: 460px;">
      <div class="card border-0 shadow-sm rounded-4 p-4 bg-body" style="border-top: 5px solid #1e3a8a !important;">
        <div class="text-center mb-3">
          <div class="d-inline-flex align-items-center gap-2 mb-2 fw-bold fs-4">
            <span class="hw-logo-mark"><i class="bi bi-heart-fill"></i></span>
            <span>Fund<span class="dot text-primary-hw">Rise</span></span>
          </div>
          <h1 class="h4 fw-bold mb-1">Forgot Password</h1>
          <p class="text-body-secondary small mb-0">
            Enter your email and we will send you a password reset link.
          </p>
        </div>

        @if (message()) {
          <div class="alert alert-success small" role="status">{{ message() }}</div>
        }
        @if (error()) {
          <div class="alert alert-danger small" role="alert">{{ error() }}</div>
        }

        <form [formGroup]="form" (ngSubmit)="onSubmit()" novalidate>
          <div class="mb-3">
            <label for="email" class="form-label">Email Address</label>
            <input
              id="email"
              type="email"
              class="form-control"
              formControlName="email"
              placeholder="Enter your email"
              autocomplete="email"
            />
            @if (form.controls.email.touched && form.controls.email.invalid) {
              <small class="text-danger">Please enter a valid email address.</small>
            }
          </div>

          <button type="submit" class="btn btn-success w-100 rounded-pill" [disabled]="loading()">
            {{ loading() ? 'Sending...' : 'Send Reset Link' }}
          </button>
        </form>

        <div class="text-center mt-3 small">
          <a routerLink="/login">Back to Login</a>
        </div>
      </div>
    </section>
  `,
})
export class ForgotPassword {
  private readonly fb = inject(FormBuilder);
  private readonly http = inject(HttpClient);

  readonly loading = signal(false);
  readonly message = signal('');
  readonly error = signal('');

  readonly form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email, Validators.maxLength(256)]],
  });

  onSubmit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.loading.set(true);
    this.message.set('');
    this.error.set('');

    this.http
      .post<{ message: string }>(
        `${environment.apiUrl}/auth/forgot-password`,
        this.form.getRawValue()
      )
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (res) => this.message.set(res.message),
        error: () => this.error.set('Could not send request. Please try again.'),
      });
  }
}
