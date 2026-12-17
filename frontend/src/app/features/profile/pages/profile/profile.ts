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

import { AuthService } from '../../../../core/auth/auth.service';
import { ProfileService } from '../../services/profile.service';
import { ToastService } from '../../../../core/toast/toast.service';
import { resolveApiAssetUrl } from '../../../../core/models/api-helpers';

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

const ALLOWED_PHOTO_TYPES = [
  { extension: '.jpg', mimeType: 'image/jpeg' },
  { extension: '.jpeg', mimeType: 'image/jpeg' },
  { extension: '.png', mimeType: 'image/png' },
  { extension: '.webp', mimeType: 'image/webp' },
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

  private readonly auth = inject(AuthService);
  private readonly profileService = inject(ProfileService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);

  // ==========================================
  // Profile state
  // ==========================================

  readonly profile = signal<ProfileResponse | null>(null);

  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly loadError = signal('');
  readonly saveError = signal('');

  // ==========================================
  // Owner role request state
  // ==========================================

  readonly requestingOwner = signal(false);
  readonly confirmingOwner = signal(false);
  readonly ownerError = signal('');

  // Only the current authenticated Backer
  // can request the Campaign Owner role.

  readonly canRequestOwner = computed(() => {

    const profile = this.profile();
    const session = this.auth.session();

    return (
      !!profile &&
      profile.role === 'Backer' &&
      session?.id === profile.id &&
      this.auth.role() === 'Backer'
    );

  });

  // ==========================================
  // Profile photo state
  // ==========================================

  readonly uploadingPhoto = signal(false);

  readonly selectedPhoto = signal<File | null>(null);

  readonly photoPreviewUrl = signal<string | null>(null);

  readonly photoError = signal('');

  private readonly failedPhotoUrl =
    signal<string | null>(null);

  // ==========================================
  // Editable profile form
  // ==========================================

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

  // Generate initials for users without a photo.

  readonly initials = computed(() => {

    const name =
      this.profile()?.fullName.trim() ?? '';

    return (
      name
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) =>
          part.charAt(0).toUpperCase()
        )
        .join('') || '?'
    );

  });

  // ==========================================
  // REVIEW FIX: Detect stale session role
  // ==========================================

  // The profile reflects the current server-side role.
  // The session keeps its existing role until a valid
  // replacement session is obtained.

  readonly roleMismatch = computed(() => {

    const profile = this.profile();
    const session = this.auth.session();
    const sessionRole = this.auth.role();

    return (
      !!profile &&
      !!session &&
      session.id === profile.id &&
      sessionRole !== null &&
      sessionRole !== profile.role
    );

  });

  // Display a readable role label.

  readonly roleLabel = computed(() => {

    const role = this.profile()?.role;

    return role === 'CampaignOwner'
      ? 'Campaign Owner'
      : role ?? '';

  });

  // Resolve both relative and absolute avatar URLs
  // using the shared API asset helper.

  readonly savedPhotoUrl = computed(() =>
    resolveApiAssetUrl(this.profile()?.photoUrl)
  );

  // Preview takes priority over the saved photo.

  readonly visiblePhotoUrl = computed(() => {

    const url =
      this.photoPreviewUrl() ??
      this.savedPhotoUrl();

    if (!url || url === this.failedPhotoUrl()) {
      return null;
    }

    return url;

  });

  // ==========================================
  // Component initialization
  // ==========================================

  constructor() {

    this.profileForm.valueChanges
      .pipe(
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(() => {
        this.saveError.set('');
      });

    // Release temporary photo resources.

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

  // ==========================================
  // Load profile
  // ==========================================

  loadProfile(): void {

    if (
      this.loading() ||
      this.saving() ||
      this.uploadingPhoto() ||
      this.requestingOwner()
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

        finalize(() => {
          this.loading.set(false);
        }),

      )
      .subscribe({

        next: (profile) => {

          this.setProfile(profile);

          // Synchronize the saved name
          // with the authentication session.

          this.auth.updateProfileName(
            profile.id,
            profile.fullName,
          );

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

  // ==========================================
  // Update profile
  // ==========================================

  saveProfile(): void {

    if (
      this.saving() ||
      this.loading() ||
      this.uploadingPhoto() ||
      this.requestingOwner() ||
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

    // Avoid unnecessary update requests.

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

        finalize(() => {
          this.saving.set(false);
        }),

      )
      .subscribe({

        next: (profile) => {

          this.setProfile(profile);

          // Update the header name immediately.

          this.auth.updateProfileName(
            profile.id,
            profile.fullName,
          );

          this.toast.showSuccess(
            'Profile updated successfully.',
          );

        },

        error: (error: unknown) => {

          if (
            error instanceof HttpErrorResponse &&
            error.status === 400
          ) {

            const parsed =
              parseProblemDetails(error);

            applyFieldErrors(
              this.profileForm,
              parsed.fieldErrors,
            );

            // REVIEW FIX:
            // Give actionable instructions when field
            // validation errors have been applied.

            if (
              this.fullName.hasError('server') ||
              this.phoneNumber.hasError('server')
            ) {

              this.saveError.set(
                'Please correct the highlighted fields and try again.',
              );

              return;

            }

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

  // Restore the saved personal information.

  resetForm(): void {

    const profile = this.profile();

    if (
      !profile ||
      this.saving() ||
      this.uploadingPhoto() ||
      this.requestingOwner()
    ) {
      return;
    }

    this.setProfile(profile);

  }

  // Remove surrounding whitespace.

  trimField(field: ProfileField): void {

    const control =
      this.profileForm.controls[field];

    const trimmed =
      control.value.trim();

    if (trimmed !== control.value) {
      control.setValue(trimmed);
    }

  }

  // ==========================================
  // Form validation messages
  // ==========================================

  fieldError(field: ProfileField): string {

    const control =
      this.profileForm.controls[field];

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

  // ==========================================
  // Campaign Owner role request
  // ==========================================

  startOwnerRequest(): void {

    if (
      !this.canRequestOwner() ||
      this.loading() ||
      this.saving() ||
      this.uploadingPhoto() ||
      this.requestingOwner()
    ) {
      return;
    }

    this.ownerError.set('');

    this.confirmingOwner.set(true);

  }

  // Cancel before sending the request.

  cancelOwnerRequest(): void {

    if (!this.requestingOwner()) {

      this.confirmingOwner.set(false);

      this.ownerError.set('');

    }

  }

  // Request the Owner role through the backend.

  requestOwnerRole(): void {

    const current = this.profile();

    const token = this.auth.token();

    if (
      !current ||
      !token ||
      !this.canRequestOwner() ||
      !this.confirmingOwner() ||
      this.loading() ||
      this.saving() ||
      this.uploadingPhoto() ||
      this.requestingOwner()
    ) {
      return;
    }

    this.ownerError.set('');

    this.requestingOwner.set(true);

    this.profileService
      .requestOwnerRole()
      .pipe(

        takeUntilDestroyed(this.destroyRef),

        finalize(() => {
          this.requestingOwner.set(false);
        }),

      )
      .subscribe({

        next: (response) => {

          // Reject a delayed response if the session
          // has changed or the user has logged out.

          if (
            this.auth.token() !== token ||
            this.auth.session()?.id !== current.id
          ) {

            this.confirmingOwner.set(false);

            this.ownerError.set(
              'Your session changed. Please sign in again to check your account role.',
            );

            return;

          }

          // Validate the backend upgrade response.

          if (
            !response ||
            response.id !== current.id ||
            response.role !== 'CampaignOwner' ||
            typeof response.token !== 'string' ||
            !response.token.trim() ||
            typeof response.expiresAt !== 'string' ||
            !(Date.parse(response.expiresAt) > Date.now())
          ) {

            this.confirmingOwner.set(false);

            this.ownerError.set(
              'The server did not return a valid Owner session. Please sign in again to check your account role.',
            );

            return;

          }

          // Replace the token, role and expiry while
          // preserving existing user identity fields.

          const sessionSaved =
            this.auth.saveSession(response);

          if (!sessionSaved) {

            this.confirmingOwner.set(false);

            this.ownerError.set(
              'Unable to update your session. Please sign in again to check your account role.',
            );

            return;

          }

          // Update the displayed role without clearing
          // unsaved personal information or photo selections.

          this.profile.update(profile =>
            profile
              ? {
                  ...profile,
                  role: response.role,
                }
              : profile,
          );

          this.confirmingOwner.set(false);

          this.toast.showSuccess(
            'You are now a Campaign Owner.',
          );

        },

        error: (error: unknown) => {

          this.ownerError.set(

            error instanceof HttpErrorResponse &&
            error.status === 404
              ? 'Your account or the Campaign Owner role could not be found.'
              : this.getErrorMessage(
                  error,
                  'Unable to request the Campaign Owner role. Please try again.',
                ),

          );

        },

      });

  }

  // ==========================================
  // Profile photo selection
  // ==========================================

  onPhotoSelected(event: Event): void {

    const input =
      event.target as HTMLInputElement;

    const file = input.files?.[0];

    // Allow selecting the same file again.

    input.value = '';

    if (!file) {
      return;
    }

    this.selectPhoto(file);

  }

  // Validate and preview the selected image.

  selectPhoto(file: File): void {

    if (
      this.loading() ||
      this.saving() ||
      this.uploadingPhoto() ||
      this.requestingOwner() ||
      !this.profile()
    ) {
      return;
    }

    this.photoError.set('');

    // Reject empty images.

    if (file.size === 0) {

      this.photoError.set(
        'Please select a non-empty image.',
      );

      return;

    }

    // Reject images larger than 2 MB.

    if (file.size > MAX_PHOTO_SIZE) {

      this.photoError.set(
        'Image must not exceed 2 MB.',
      );

      return;

    }

    const fileName =
      file.name.toLowerCase();

    // Find the supported extension and MIME type.

    const allowedType = ALLOWED_PHOTO_TYPES.find(
      ({ extension }) =>
        fileName.endsWith(extension),
    );

    if (!allowedType) {

      this.photoError.set(
        'Only JPG, JPEG, PNG and WEBP images are allowed.',
      );

      return;

    }

    // Allow empty MIME types because some browsers
    // do not provide this information.
    // Actual content validation remains server-side.

    const mimeType =
      file.type.toLowerCase();

    if (mimeType && mimeType !== allowedType.mimeType) {

      this.photoError.set(
        'The selected image type does not match its file extension.',
      );

      return;

    }

    // Create the new preview before discarding
    // the previous valid selection.

    try {

      const previewUrl =
        URL.createObjectURL(file);

      this.releasePhotoPreview();

      this.selectedPhoto.set(file);

      this.photoPreviewUrl.set(previewUrl);

    } catch {

      // Preserve the previous valid selection
      // when preview creation fails.

      this.photoError.set(
        'Unable to preview the selected image.',
      );

    }

  }

  // ==========================================
  // Profile photo upload
  // ==========================================

  uploadProfilePhoto(): void {

    const file = this.selectedPhoto();

    if (
      !file ||
      !this.profile() ||
      this.loading() ||
      this.saving() ||
      this.uploadingPhoto() ||
      this.requestingOwner()
    ) {
      return;
    }

    this.photoError.set('');

    this.uploadingPhoto.set(true);

    this.profileService
      .uploadPhoto(file)
      .pipe(

        takeUntilDestroyed(this.destroyRef),

        finalize(() => {
          this.uploadingPhoto.set(false);
        }),

      )
      .subscribe({

        next: (profile) => {

          // Preserve unsaved personal information.

          this.profile.set(profile);

          this.auth.updateProfileName(
            profile.id,
            profile.fullName,
          );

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

  // Cancel the selected photo.

  cancelPhotoSelection(): void {

    if (
      this.uploadingPhoto() ||
      this.requestingOwner()
    ) {
      return;
    }

    this.releasePhotoPreview();

    this.photoError.set('');

  }

  // Fall back to initials when an image fails to load.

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

  // Release temporary preview resources.

  private releasePhotoPreview(): void {

    const url = this.photoPreviewUrl();

    if (url) {
      URL.revokeObjectURL(url);
    }

    this.photoPreviewUrl.set(null);

    this.selectedPhoto.set(null);

  }

  // ==========================================
  // Profile state helpers
  // ==========================================

  private setProfile(
    profile: ProfileResponse,
  ): void {

    this.profile.set(profile);

    this.profileForm.reset({
      fullName: profile.fullName,
      phoneNumber: profile.phoneNumber,
    });

    this.saveError.set('');

  }

  // ==========================================
  // API error handling
  // ==========================================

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

      // REVIEW FIX:
      // Preserve a meaningful backend detail for
      // forbidden requests when it is available.

      if (error.status === 403) {

        const detail = error.error?.detail;

        return typeof detail === 'string' && detail.trim()
          ? detail.trim()
          : 'You do not have permission to perform this action.';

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