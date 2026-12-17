import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { EMPTY, catchError, finalize, of, switchMap, tap } from 'rxjs';

import {
  applyFieldErrors,
  parseProblemDetails,
} from '../../../../core/errors';
import { resolveApiAssetUrl } from '../../../../core/models/api-helpers';
import type {
  CampaignResponse,
  CreateCampaignRequest,
  UpdateCampaignRequest,
} from '../../../../core/models/campaign.models';
import type { CampaignStatus } from '../../../../core/models/campaign-status';
import type { CategoryResponse } from '../../../../core/models/category.models';
import { ToastService } from '../../../../core/toast/toast.service';
import { StateMessageComponent } from '../../../../shared/ui/state-message/state-message';
import { CategoryService } from '../../../campaigns/services/category.service';
import { OwnerCampaignService } from '../../services/owner-campaign.service';

type PageMode = 'create' | 'edit';
type LoadState = 'loading' | 'ready' | 'error' | 'forbidden' | 'not-found';

/** Statuses the owner may still edit (API CampaignTransitions.EnsureEditable). */
const EDITABLE_STATUSES: readonly CampaignStatus[] = ['Draft', 'Rejected'];

/**
 * Reject values that are empty after trimming (whitespace-only).
 * Aligns with backend FluentValidation NotEmpty on trimmed strings.
 */
function noWhitespaceOnly(): ValidatorFn {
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

/**
 * Require a whole number (integer). Fractional duration values are rejected.
 */
function integerValidator(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const value = control.value;
    if (value === null || value === undefined || value === '') {
      return null;
    }
    const num = Number(value);
    if (!Number.isFinite(num) || !Number.isInteger(num)) {
      return { integer: true };
    }
    return null;
  };
}

/**
 * Align with backend PrecisionScale(18, 2, ignoreTrailingZeros: true):
 * at most 18 significant digits total and at most 2 decimal places.
 */
function monetaryPrecisionValidator(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const value = control.value;
    if (value === null || value === undefined || value === '') {
      return null;
    }
    const num = Number(value);
    if (!Number.isFinite(num)) {
      return { monetary: true };
    }

    // Prefer the raw string when available so trailing decimals are visible.
    const raw = typeof value === 'string' ? value.trim() : String(value);

    let text: string;
    if (/^-?\d+(\.\d+)?$/.test(raw)) {
      text = raw;
    } else {
      // Number inputs may yield a number; use a stable decimal representation.
      text = num.toFixed(10).replace(/\.?0+$/, '');
      if (text === '-0') {
        text = '0';
      }
    }

    const negative = text.startsWith('-');
    const unsigned = negative ? text.slice(1) : text;
    const [intPart = '', fracPart = ''] = unsigned.split('.');

    if (fracPart.length > 2) {
      return { monetary: true };
    }

    const digits = intPart.replace(/^0+/, '') + fracPart;
    const significant = digits.length === 0 ? 0 : digits.length;
    if (significant > 18) {
      return { monetary: true };
    }

    return null;
  };
}

/**
 * FE-17 / FR-08 — Campaign create & edit form (Campaign Owner).
 *
 * Routes:
 * - /owner/campaigns/new
 * - /owner/campaigns/:id/edit
 *
 * Form contract for FE-18 / FE-19:
 * - `campaignId` signal is set after create / when editing.
 * - `isEditable` is true only for Draft and Rejected.
 * - Reward tiers manager mounts below the form when `mode === 'edit'` and
 *   `campaignId` is set (placeholder region with id `reward-tiers-slot`).
 */
@Component({
  selector: 'app-campaign-form',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, StateMessageComponent],
  templateUrl: './campaign-form.html',
  styleUrl: './campaign-form.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CampaignFormPage implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly ownerCampaigns = inject(OwnerCampaignService);
  private readonly categoriesApi = inject(CategoryService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  /** 'create' | 'edit' derived from the route. */
  readonly mode = signal<PageMode>('create');

  /** Loaded / created campaign id (null on the new form until save). */
  readonly campaignId = signal<number | null>(null);

  /** Current campaign status when editing. */
  readonly status = signal<CampaignStatus | null>(null);

  readonly loadState = signal<LoadState>('loading');
  readonly loadError = signal('');
  readonly formError = signal('');

  readonly saving = signal(false);
  readonly uploading = signal(false);

  /**
   * Relative cover URL returned by the upload endpoint (or loaded from the API).
   * Kept across failed campaign saves so the user does not re-upload.
   */
  readonly coverUrl = signal<string | null>(null);

  readonly categories = signal<CategoryResponse[]>([]);
  readonly categoriesError = signal('');

  /** Decision reason shown for Rejected campaigns. */
  readonly decisionReason = signal<string | null>(null);

  /**
   * Monotonic generation counters bumped on every route-param change and on
   * each new save/upload. Responses that finish after a later generation are
   * ignored so they cannot overwrite another campaign's form state.
   */
  private loadGeneration = 0;
  private saveGeneration = 0;
  private uploadGeneration = 0;

  readonly isEditable = computed(() => {
    if (this.mode() === 'create') {
      return true;
    }
    const s = this.status();
    return s != null && (EDITABLE_STATUSES as readonly string[]).includes(s);
  });

  readonly pageTitle = computed(() =>
    this.mode() === 'create' ? 'Create campaign' : 'Edit campaign'
  );

  /** Absolute URL for the cover preview. */
  readonly coverPreviewUrl = computed(() =>
    resolveApiAssetUrl(this.coverUrl())
  );

  readonly form = this.fb.nonNullable.group({
    title: ['', [noWhitespaceOnly(), Validators.maxLength(200)]],
    summary: ['', [noWhitespaceOnly(), Validators.maxLength(500)]],
    story: ['', [noWhitespaceOnly()]],
    categoryId: [0 as number, [Validators.required, Validators.min(1)]],
    goal: [
      null as number | null,
      [Validators.required, Validators.min(0.01), monetaryPrecisionValidator()],
    ],
    durationDays: [
      30,
      [
        Validators.required,
        integerValidator(),
        Validators.min(7),
        Validators.max(60),
      ],
    ],
  });

  ngOnInit(): void {
    this.categoriesApi
      .getAll()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        catchError(() => {
          this.categoriesError.set('Could not load categories.');
          return of([] as CategoryResponse[]);
        })
      )
      .subscribe((list) => this.categories.set(list));

    this.route.paramMap
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        switchMap((params) => {
          // Invalidate any in-flight load / save / upload for the previous route.
          this.loadGeneration += 1;
          this.saveGeneration += 1;
          this.uploadGeneration += 1;
          const generation = this.loadGeneration;

          // Drop pending UI flags so a late response cannot re-enable them.
          this.saving.set(false);
          this.uploading.set(false);

          const rawId = params.get('id');
          if (!rawId) {
            this.mode.set('create');
            this.campaignId.set(null);
            this.status.set(null);
            this.decisionReason.set(null);
            this.loadState.set('ready');
            this.loadError.set('');
            this.resetFormForCreate();
            return EMPTY;
          }

          const id = Number(rawId);
          if (!Number.isInteger(id) || id <= 0) {
            this.mode.set('edit');
            this.loadState.set('not-found');
            this.loadError.set('This campaign address is not valid.');
            return EMPTY;
          }

          this.mode.set('edit');
          this.campaignId.set(id);
          this.loadState.set('loading');
          this.loadError.set('');

          return this.ownerCampaigns.getById(id).pipe(
            tap((campaign) => {
              if (generation !== this.loadGeneration) {
                return;
              }
              this.applyCampaign(campaign);
            }),
            catchError((err: unknown) => {
              if (generation !== this.loadGeneration) {
                return EMPTY;
              }
              this.handleLoadError(err);
              return EMPTY;
            })
          );
        })
      )
      .subscribe();
  }

  onCoverSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    // Allow selecting the same file again after an error.
    input.value = '';

    // Guard: no upload while another is in flight, while saving, or when read-only.
    if (!file || this.uploading() || this.saving() || !this.isEditable()) {
      return;
    }

    this.formError.set('');
    this.uploading.set(true);
    this.uploadGeneration += 1;
    const generation = this.uploadGeneration;

    this.ownerCampaigns
      .uploadCover(file)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          if (generation === this.uploadGeneration) {
            this.uploading.set(false);
          }
        })
      )
      .subscribe({
        next: (imageUrl) => {
          if (generation !== this.uploadGeneration) {
            return;
          }
          this.coverUrl.set(imageUrl);
          this.toast.showSuccess('Cover image uploaded.');
        },
        error: (err: unknown) => {
          if (generation !== this.uploadGeneration) {
            return;
          }
          const detail = this.extractUploadError(err);
          this.formError.set(detail);
          this.toast.showError(detail);
        },
      });
  }

  clearCover(): void {
    if (!this.isEditable() || this.saving() || this.uploading()) {
      return;
    }
    this.coverUrl.set(null);
  }

  onSubmit(): void {
    if (this.saving() || this.uploading() || !this.isEditable()) {
      return;
    }

    this.form.markAllAsTouched();
    if (this.form.invalid) {
      this.formError.set('Please fix the highlighted fields.');
      return;
    }

    const raw = this.form.getRawValue();
    const body: CreateCampaignRequest | UpdateCampaignRequest = {
      title: raw.title.trim(),
      summary: raw.summary.trim(),
      story: raw.story.trim(),
      categoryId: Number(raw.categoryId),
      goal: Number(raw.goal),
      durationDays: Number(raw.durationDays),
      coverImageUrl: this.coverUrl(),
    };

    this.saving.set(true);
    this.formError.set('');
    // Prevent concurrent edits while the request is in flight.
    this.form.disable({ emitEvent: false });
    this.saveGeneration += 1;
    const generation = this.saveGeneration;

    if (this.mode() === 'create') {
      this.ownerCampaigns
        .create(body)
        .pipe(
          takeUntilDestroyed(this.destroyRef),
          finalize(() => {
            if (generation === this.saveGeneration) {
              this.saving.set(false);
              // Re-enable only if still on create mode and editable.
              if (this.mode() === 'create' && this.isEditable()) {
                this.form.enable({ emitEvent: false });
              }
            }
          })
        )
        .subscribe({
          next: (created) => {
            if (generation !== this.saveGeneration) {
              return;
            }
            this.toast.showSuccess('Campaign created as Draft.');
            // Redirect to edit so the owner can add reward tiers (FE-18).
            void this.router.navigate(['/owner/campaigns', created.id, 'edit']);
          },
          error: (err: unknown) => {
            if (generation !== this.saveGeneration) {
              return;
            }
            this.handleSaveError(err);
          },
        });
      return;
    }

    const id = this.campaignId();
    if (id == null) {
      this.saving.set(false);
      if (this.isEditable()) {
        this.form.enable({ emitEvent: false });
      }
      return;
    }

    this.ownerCampaigns
      .update(id, body)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          if (generation === this.saveGeneration) {
            this.saving.set(false);
            // Ensure form is re-enabled on failure when still editable.
            if (this.isEditable() && this.form.disabled) {
              this.form.enable({ emitEvent: false });
            }
          }
        })
      )
      .subscribe({
        next: (updated) => {
          if (generation !== this.saveGeneration) {
            return;
          }
          this.applyCampaign(updated);
          this.toast.showSuccess('Campaign saved.');
        },
        error: (err: unknown) => {
          if (generation !== this.saveGeneration) {
            return;
          }
          this.handleSaveError(err);
        },
      });
  }

  controlInvalid(name: keyof typeof this.form.controls): boolean {
    const c = this.form.controls[name];
    return c.invalid && (c.touched || c.dirty);
  }

  controlError(name: keyof typeof this.form.controls): string {
    const c = this.form.controls[name];
    if (!c.errors) {
      return '';
    }
    if (c.errors['server']) {
      return String(c.errors['server']);
    }
    if (c.errors['required']) {
      return 'This field is required.';
    }
    if (c.errors['maxlength']) {
      const max = c.errors['maxlength'].requiredLength;
      return `Must be at most ${max} characters.`;
    }
    if (c.errors['integer']) {
      return 'Campaign duration must be a whole number of days.';
    }
    if (c.errors['monetary']) {
      return 'Campaign goal must have a valid monetary format.';
    }
    if (c.errors['min']) {
      if (name === 'goal') {
        return 'Campaign goal must be greater than zero.';
      }
      if (name === 'durationDays') {
        return 'Campaign duration must be between 7 and 60 days.';
      }
      if (name === 'categoryId') {
        return 'Please select a category.';
      }
      return 'Value is too small.';
    }
    if (c.errors['max']) {
      return 'Campaign duration must be between 7 and 60 days.';
    }
    return 'Invalid value.';
  }

  private resetFormForCreate(): void {
    this.form.reset({
      title: '',
      summary: '',
      story: '',
      categoryId: 0,
      goal: null,
      durationDays: 30,
    });
    this.form.enable({ emitEvent: false });
    this.coverUrl.set(null);
    this.formError.set('');
  }

  private applyCampaign(campaign: CampaignResponse): void {
    this.campaignId.set(campaign.id);
    this.status.set(campaign.status);
    this.decisionReason.set(campaign.decisionReason);
    this.coverUrl.set(campaign.coverImageUrl);
    this.formError.set('');
    this.loadState.set('ready');

    this.form.patchValue({
      title: campaign.title,
      summary: campaign.summary,
      story: campaign.story,
      categoryId: campaign.categoryId,
      goal: campaign.goal,
      durationDays: campaign.durationDays,
    });

    if ((EDITABLE_STATUSES as readonly string[]).includes(campaign.status)) {
      this.form.enable({ emitEvent: false });
    } else {
      this.form.disable({ emitEvent: false });
    }
  }

  private handleLoadError(err: unknown): void {
    const http = err instanceof HttpErrorResponse ? err : null;
    const parsed = parseProblemDetails(err);

    if (http?.status === 403) {
      this.loadState.set('forbidden');
      this.loadError.set(
        parsed.detail || 'You are not allowed to view this campaign.'
      );
      return;
    }
    if (http?.status === 404) {
      this.loadState.set('not-found');
      this.loadError.set(parsed.detail || 'Campaign not found.');
      return;
    }
    if (http?.status === 401) {
      this.loadState.set('forbidden');
      this.loadError.set('Please sign in as a Campaign Owner to continue.');
      return;
    }

    this.loadState.set('error');
    this.loadError.set(parsed.detail);
  }

  private handleSaveError(err: unknown): void {
    const parsed = parseProblemDetails(err);
    applyFieldErrors(this.form, parsed.fieldErrors);
    this.formError.set(parsed.detail);
    // coverUrl is intentionally left as-is so retries do not re-upload.
    // Form values are preserved; only enable if still editable.
    if (this.isEditable()) {
      this.form.enable({ emitEvent: false });
    }
  }

  private extractUploadError(err: unknown): string {
    if (err instanceof HttpErrorResponse) {
      // API may return a plain string body for some validation failures.
      if (typeof err.error === 'string' && err.error.trim()) {
        return err.error.trim();
      }
    }
    return parseProblemDetails(err).detail;
  }
}
