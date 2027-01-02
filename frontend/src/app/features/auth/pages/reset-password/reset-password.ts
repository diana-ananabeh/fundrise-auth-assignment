import { Component, inject, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { environment } from '../../../../../environments/environment';

@Component({
  selector: 'app-reset-password',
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
          <h1 class="h4 fw-bold mb-1">Reset Password</h1>
          <p class="text-body-secondary small mb-0">
            Choose a new password (at least 8 characters).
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
            <label for="newPassword" class="form-label">New Password</label>
            <input
              id="newPassword"
              type="password"
              class="form-control"
              formControlName="newPassword"
              placeholder="Enter new password"
              autocomplete="new-password"
            />
            @if (form.controls.newPassword.touched && form.controls.newPassword.invalid) {
              <small class="text-danger">Password must be at least 8 characters.</small>
            }
          </div>

          <div class="mb-3">
            <label for="confirmPassword" class="form-label">Confirm Password</label>
            <input
              id="confirmPassword"
              type="password"
              class="form-control"
              formControlName="confirmPassword"
              placeholder="Confirm new password"
              autocomplete="new-password"
            />
            @if (
              form.controls.confirmPassword.touched &&
              form.value.newPassword !== form.value.confirmPassword
            ) {
              <small class="text-danger">Passwords do not match.</small>
            }
          </div>

          <button
            type="submit"
            class="btn btn-success w-100 rounded-pill"
            [disabled]="loading() || !token"
          >
            {{ loading() ? 'Resetting...' : 'Reset Password' }}
          </button>
        </form>

        <div class="text-center mt-3 small">
          <a routerLink="/login">Back to Login</a>
        </div>
      </div>
    </section>
  `,
})
export class ResetPassword {
  private readonly fb = inject(FormBuilder);
  private readonly http = inject(HttpClient);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly token = this.route.snapshot.queryParamMap.get('token') ?? '';
  readonly loading = signal(false);
  readonly message = signal('');
  readonly error = signal(this.token ? '' : 'Invalid or missing reset link.');

  readonly form = this.fb.nonNullable.group({
    newPassword: ['', [Validators.required, Validators.minLength(8), Validators.maxLength(72)]],
    confirmPassword: ['', [Validators.required]],
  });

  onSubmit(): void {
    if (!this.token) return;
    if (this.form.invalid || this.form.value.newPassword !== this.form.value.confirmPassword) {
      this.form.markAllAsTouched();
      return;
    }

    this.loading.set(true);
    this.error.set('');

    this.http
      .post<{ message: string }>(`${environment.apiUrl}/auth/reset-password`, {
        token: this.token,
        newPassword: this.form.value.newPassword,
        confirmPassword: this.form.value.confirmPassword,
      })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (res) => {
          this.message.set(res.message);
          setTimeout(() => void this.router.navigateByUrl('/login'), 1500);
        },
        error: (err: HttpErrorResponse) => {
          this.error.set(err.error?.detail || 'This reset link is invalid or has expired.');
        },
      });
  }
}
