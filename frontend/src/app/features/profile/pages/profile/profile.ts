import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  DestroyRef,
  inject,
  signal,
  computed,
  ChangeDetectionStrategy,
} from '@angular/core';

import {
  FormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';

import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';

import { ProfileService } from '../../services/profile.service';
import { ToastService } from '../../../../core/toast/toast.service';

import type {
  ProfileResponse,
  UpdateProfileRequest,
} from '../../../../core/models/profile.models';

import {
  parseProblemDetails,
  applyFieldErrors,
} from '../../../../core/errors';

type ProfileField = 'fullName' | 'phoneNumber';

const PHONE_PATTERN =
  /^(?:07[0-9]{8}|\+9627[0-9]{8}|07[0-9]-[0-9]{3}-[0-9]{4})(?![\s\S])/;

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [ReactiveFormsModule, DatePipe],
  templateUrl: './profile.html',
  styleUrl: './profile.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Profile {
  private readonly profileService = inject(ProfileService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);

  readonly profile = signal<ProfileResponse | null>(null);

  readonly loading = signal(false);
  readonly saving = signal(false);

  readonly loadError = signal('');
  readonly saveError = signal('');

  readonly profileForm = this.fb.nonNullable.group({
    fullName: [
      '',
      [
        Validators.required,
        Validators.pattern(/\S/),
        Validators.maxLength(150),
      ],
    ],
    phoneNumber: [
      '',
      [
        Validators.required,
        Validators.maxLength(30),
        Validators.pattern(PHONE_PATTERN),
      ],
    ],
  });

  readonly initials = computed(() => {
    const name = this.profile()?.fullName.trim() ?? '';

    return (
      name
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part.charAt(0).toUpperCase())
        .join('') || '?'
    );
  });

  readonly roleLabel = computed(() => {
    const role = this.profile()?.role;

    return role === 'CampaignOwner'
      ? 'Campaign Owner'
      : role ?? '';
  });

  constructor() {
    this.profileForm.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.saveError.set(''));

    this.loadProfile();
  }

  get fullName() {
    return this.profileForm.controls.fullName;
  }

  get phoneNumber() {
    return this.profileForm.controls.phoneNumber;
  }

  loadProfile(): void {
    if (this.loading() || this.saving()) {
      return;
    }

    this.loading.set(true);
    this.loadError.set('');

    this.profileService
      .getProfile()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false)),
      )
      .subscribe({
        next: (profile) => {
          this.setProfile(profile);
        },
        error: (error: unknown) => {
          this.profile.set(null);

          this.loadError.set(
            this.getErrorMessage(
              error,
              'Unable to load your profile. Please try again.',
            ),
          );
        },
      });
  }

  saveProfile(): void {
    if (this.saving() || this.loading() || !this.profile()) {
      return;
    }

    this.saveError.set('');

    this.trimField('fullName');
    this.trimField('phoneNumber');

    this.profileForm.markAllAsTouched();

    if (this.profileForm.invalid) {
      return;
    }

    const request: UpdateProfileRequest =
      this.profileForm.getRawValue();

    const current = this.profile();

    if (
      current &&
      request.fullName === current.fullName &&
      request.phoneNumber === current.phoneNumber
    ) {
      this.profileForm.markAsPristine();
      return;
    }

    this.saving.set(true);

    this.profileService
      .updateProfile(request)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.saving.set(false)),
      )
      .subscribe({
        next: (profile) => {
          this.setProfile(profile);

          this.toast.showSuccess(
            'Profile updated successfully.',
          );
        },
        error: (error: unknown) => {
          if (
            error instanceof HttpErrorResponse &&
            error.status === 400
          ) {
            const parsed = parseProblemDetails(error);

            applyFieldErrors(
              this.profileForm,
              parsed.fieldErrors,
            );
          }

          this.saveError.set(
            this.getErrorMessage(
              error,
              'Unable to update your profile. Please try again.',
            ),
          );
        },
      });
  }

  resetForm(): void {
    const profile = this.profile();

    if (!profile || this.saving()) {
      return;
    }

    this.setProfile(profile);
  }

  trimField(field: ProfileField): void {
    const control = this.profileForm.controls[field];
    const trimmed = control.value.trim();

    if (trimmed !== control.value) {
      control.setValue(trimmed);
    }
  }

  fieldError(field: ProfileField): string {
    const control = this.profileForm.controls[field];

    if (!control.touched || !control.errors) {
      return '';
    }

    if (control.hasError('server')) {
      return control.getError('server');
    }

    if (field === 'fullName') {
      if (
        control.hasError('required') ||
        control.hasError('pattern')
      ) {
        return 'Full name is required.';
      }

      if (control.hasError('maxlength')) {
        return 'Full name cannot exceed 150 characters.';
      }
    }

    if (field === 'phoneNumber') {
      if (control.hasError('required')) {
        return 'Phone number is required.';
      }

      if (control.hasError('maxlength')) {
        return 'Phone number cannot exceed 30 characters.';
      }

      if (control.hasError('pattern')) {
        return 'Enter a valid Jordanian phone number.';
      }
    }

    return 'Invalid value.';
  }

  private setProfile(profile: ProfileResponse): void {
    this.profile.set(profile);

    this.profileForm.reset({
      fullName: profile.fullName,
      phoneNumber: profile.phoneNumber,
    });

    this.saveError.set('');
  }

  private getErrorMessage(
    error: unknown,
    fallback: string,
  ): string {
    if (error instanceof HttpErrorResponse) {
      if (error.status === 0) {
        return 'Unable to connect to the server.';
      }

      if (error.status === 401) {
        return 'Your session has expired. Please log in again.';
      }

      if (error.status === 403) {
        return 'You do not have permission to perform this action.';
      }

      if (error.status === 404) {
        return 'Profile not found.';
      }

      if (error.status >= 500) {
        return fallback;
      }

      if (error.status === 400) {
        return parseProblemDetails(error).detail;
      }
    }

    return fallback;
  }
}