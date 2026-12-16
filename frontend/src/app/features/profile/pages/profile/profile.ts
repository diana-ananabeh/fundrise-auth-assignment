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
import { environment } from '../../../../../environments/environment';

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

const MAX_PHOTO_SIZE = 2 * 1024 * 1024;

const ALLOWED_PHOTO_EXTENSIONS = [
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
];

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

  // Profile state
  readonly profile = signal<ProfileResponse | null>(null);

  readonly loading = signal(false);
  readonly saving = signal(false);

  readonly loadError = signal('');
  readonly saveError = signal('');

  // Profile photo state
  readonly uploadingPhoto = signal(false);

  readonly selectedPhoto = signal<File | null>(null);

  readonly photoPreviewUrl = signal<string | null>(null);

  readonly photoError = signal('');

  private readonly failedPhotoUrl = signal<string | null>(null);

  // Editable profile form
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

  // Generate initials for users without a profile photo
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

  // Display a readable account role
  readonly roleLabel = computed(() => {
    const role = this.profile()?.role;

    return role === 'CampaignOwner'
      ? 'Campaign Owner'
      : role ?? '';
  });

  // Resolve the saved backend photo URL
  readonly savedPhotoUrl = computed(() => {
    const photoUrl = this.profile()?.photoUrl;

    if (!photoUrl) {
      return null;
    }

    if (!photoUrl.startsWith('/uploads/profiles/')) {
      return null;
    }

    const origin = environment.apiOrigin.replace(/\/$/, '');

    return `${origin}${photoUrl}`;
  });

  // Preview takes priority over the saved photo
  readonly visiblePhotoUrl = computed(() => {
    const url =
      this.photoPreviewUrl() ?? this.savedPhotoUrl();

    if (!url || url === this.failedPhotoUrl()) {
      return null;
    }

    return url;
  });

  constructor() {
    this.profileForm.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.saveError.set(''));

    // Release temporary image resources on destruction.
    this.destroyRef.onDestroy(() => {
      this.releasePhotoPreview();
    });

    this.loadProfile();
  }

  get fullName() {
    return this.profileForm.controls.fullName;
  }

  get phoneNumber() {
    return this.profileForm.controls.phoneNumber;
  }

  // Load the currently authenticated user's profile
  loadProfile(): void {
    if (
      this.loading() ||
      this.saving() ||
      this.uploadingPhoto()
    ) {
      return;
    }

    this.loading.set(true);
    this.loadError.set('');
    this.failedPhotoUrl.set(null);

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

  // Update the user's name and phone number
  saveProfile(): void {
    if (
      this.saving() ||
      this.loading() ||
      this.uploadingPhoto() ||
      !this.profile()
    ) {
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

  // Restore the last saved profile information
  resetForm(): void {
    const profile = this.profile();

    if (
      !profile ||
      this.saving() ||
      this.uploadingPhoto()
    ) {
      return;
    }

    this.setProfile(profile);
  }

  // Remove surrounding whitespace
  trimField(field: ProfileField): void {
    const control = this.profileForm.controls[field];

    const trimmed = control.value.trim();

    if (trimmed !== control.value) {
      control.setValue(trimmed);
    }
  }

  // Resolve field-specific validation errors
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

  // Handle file input changes
  onPhotoSelected(event: Event): void {
    const input = event.target as HTMLInputElement;

    const file = input.files?.[0];

    // Allow selecting the same file again.
    input.value = '';

    if (!file) {
      return;
    }

    this.selectPhoto(file);
  }

  // Validate and preview the selected image
  selectPhoto(file: File): void {
    if (
      this.loading() ||
      this.saving() ||
      this.uploadingPhoto() ||
      !this.profile()
    ) {
      return;
    }

    this.releasePhotoPreview();
    this.photoError.set('');

    // Reject empty images
    if (file.size === 0) {
      this.photoError.set(
        'Please select a non-empty image.',
      );

      return;
    }

    // Reject images larger than 2 MB
    if (file.size > MAX_PHOTO_SIZE) {
      this.photoError.set(
        'Image must not exceed 2 MB.',
      );

      return;
    }

    // Validate the image extension
    const fileName = file.name.toLowerCase();

    const validExtension =
      ALLOWED_PHOTO_EXTENSIONS.some(
        (extension) => fileName.endsWith(extension),
      );

    if (!validExtension) {
      this.photoError.set(
        'Only JPG, JPEG, PNG and WEBP images are allowed.',
      );

      return;
    }

    // Create a temporary local image preview.
    try {
      const previewUrl = URL.createObjectURL(file);

      this.selectedPhoto.set(file);
      this.photoPreviewUrl.set(previewUrl);
    } catch {
      this.photoError.set(
        'Unable to preview the selected image.',
      );
    }
  }

  // Upload the selected profile image
  uploadProfilePhoto(): void {
    const file = this.selectedPhoto();

    if (
      !file ||
      !this.profile() ||
      this.loading() ||
      this.saving() ||
      this.uploadingPhoto()
    ) {
      return;
    }

    this.photoError.set('');
    this.uploadingPhoto.set(true);

    this.profileService
      .uploadPhoto(file)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.uploadingPhoto.set(false)),
      )
      .subscribe({
        next: (profile) => {
          // Update the saved profile without discarding
          // unsaved personal information form values.
          this.profile.set(profile);

          this.failedPhotoUrl.set(null);
          this.releasePhotoPreview();

          this.toast.showSuccess(
            'Profile photo updated successfully.',
          );
        },

        error: (error: unknown) => {
          this.photoError.set(
            this.getErrorMessage(
              error,
              'Unable to upload your profile photo. Please try again.',
            ),
          );
        },
      });
  }

  // Cancel the selected photo
  cancelPhotoSelection(): void {
    if (this.uploadingPhoto()) {
      return;
    }

    this.releasePhotoPreview();
    this.photoError.set('');
  }

  // Fall back to initials when an image fails to load
  onPhotoError(url: string): void {
    if (url === this.photoPreviewUrl()) {
      this.releasePhotoPreview();

      this.photoError.set(
        'The selected file could not be displayed as an image.',
      );

      return;
    }

    if (url === this.savedPhotoUrl()) {
      this.failedPhotoUrl.set(url);
    }
  }

  // Release temporary preview resources
  private releasePhotoPreview(): void {
    const url = this.photoPreviewUrl();

    if (url) {
      URL.revokeObjectURL(url);
    }

    this.photoPreviewUrl.set(null);
    this.selectedPhoto.set(null);
  }

  // Update profile state and populate the form
  private setProfile(profile: ProfileResponse): void {
    this.profile.set(profile);

    this.profileForm.reset({
      fullName: profile.fullName,
      phoneNumber: profile.phoneNumber,
    });

    this.saveError.set('');
  }

  // Resolve API error messages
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

      if (error.status === 413) {
        return 'The selected image exceeds the upload size limit.';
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