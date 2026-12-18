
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
import type { CampaignResponse } from '../../../../core/models/campaign.models';
import type { CampaignStatus } from '../../../../core/models/campaign-status';
import type { CategoryResponse } from '../../../../core/models/category.models';
import { ToastService } from '../../../../core/toast/toast.service';
import { StateMessageComponent } from '../../../../shared/ui/state-message/state-message';
import { CategoryService } from '../../../campaigns/services/category.service';
import { RewardTiersManagerComponent } from '../../components/reward-tiers-manager/reward-tiers-manager';
import {
  OwnerCampaignService,
  type CampaignWriteRequest,
} from '../../services/owner-campaign.service';

type PageMode = 'create' | 'edit';
type LoadState = 'loading' | 'ready' | 'error' | 'forbidden' | 'not-found';

const EDITABLE_STATUSES: readonly CampaignStatus[] = ['Draft', 'Rejected'];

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

/** Decimal money text: digits with an optional fraction. No sign, no exponent. */
const MONEY_PATTERN = /^\d+(\.\d+)?$/;

/**
 * Align with backend PrecisionScale(18, 2, ignoreTrailingZeros: true):
 * maximum 16 integer digits and 2 effective decimal places.
 *
 * The check runs on the raw string, never on a JavaScript number, so
 * values beyond Number.MAX_SAFE_INTEGER are validated exactly.
 */
function monetaryPrecisionValidator(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const value = control.value;

    if (value === null || value === undefined || value === '') {
      return null;
    }

    const raw = String(value).trim();

    // Whitespace-only input is reported by the required validator.
    if (raw === '') {
      return null;
    }

    const match = MONEY_PATTERN.exec(raw);

    if (!match) {
      return { monetary: true };
    }

    const [intPart, fracPart = ''] = raw.split('.');
    const effectiveFractionDigits = fracPart.replace(/0+$/, '').length;
    const integerDigits = intPart.replace(/^0+(?=\d)/, '').length;

    if (effectiveFractionDigits > 2 || integerDigits > 16) {
      return { monetary: true };
    }

    return null;
  };
}

/** The amount must be greater than zero (checked on the string, not a number). */
function positiveMoneyValidator(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const value = control.value;

    if (value === null || value === undefined || value === '') {
      return null;
    }

    const raw = String(value).trim();

    // Malformed values are reported by monetaryPrecisionValidator.
    if (!MONEY_PATTERN.test(raw)) {
      return null;
    }

    return /[1-9]/.test(raw) ? null : { min: { min: 0.01, actual: raw } };
  };
}

/**
 * The API returns goal as a JSON number. Convert it to plain decimal text for
 * the form without exponent notation.
 */
function goalToString(goal: number | string | null | undefined): string {
  if (goal === null || goal === undefined) {
    return '';
  }

  if (typeof goal === 'string') {
    return goal.trim();
  }

  if (!Number.isFinite(goal)) {
    return '';
  }

  const text = String(goal);

  return /e/i.test(text)
    ? goal.toLocaleString('en-US', {
        useGrouping: false,
        maximumFractionDigits: 2,
      })
    : text;
}

@Component({
  selector: 'app-campaign-form',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    StateMessageComponent,
    RewardTiersManagerComponent,
  ],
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

  readonly mode = signal<PageMode>('create');
  readonly campaignId = signal<number | null>(null);
  readonly status = signal<CampaignStatus | null>(null);

  readonly loadState = signal<LoadState>('loading');
  readonly loadError = signal('');
  readonly formError = signal('');

  readonly saving = signal(false);
  readonly uploading = signal(false);

  readonly coverUrl = signal<string | null>(null);

  readonly categories = signal<CategoryResponse[]>([]);
  readonly categoriesError = signal('');

  readonly decisionReason = signal<string | null>(null);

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

  readonly coverPreviewUrl = computed(() =>
    resolveApiAssetUrl(this.coverUrl())
  );

  readonly form = this.fb.nonNullable.group({
    title: ['', [noWhitespaceOnly(), Validators.maxLength(200)]],
    summary: ['', [noWhitespaceOnly(), Validators.maxLength(500)]],
    story: ['', [noWhitespaceOnly()]],
    categoryId: [0 as number, [Validators.required, Validators.min(1)]],
    goal: [
      '',
      [
        noWhitespaceOnly(),
        monetaryPrecisionValidator(),
        positiveMoneyValidator(),
      ],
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
          this.loadGeneration += 1;
          this.saveGeneration += 1;
          this.uploadGeneration += 1;

          const generation = this.loadGeneration;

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

    input.value = '';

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

    const body: CampaignWriteRequest = {
      title: raw.title.trim(),
      summary: raw.summary.trim(),
      story: raw.story.trim(),
      categoryId: Number(raw.categoryId),
      goal: raw.goal.trim(),
      durationDays: Number(raw.durationDays),
      coverImageUrl: this.coverUrl(),
    };

    this.saving.set(true);
    this.formError.set('');
    this.form.disable({ emitEvent: false });

    this.saveGeneration += 1;
    const generation = this.saveGeneration;

    if (this.mode() === 'create') {
      this.ownerCampaigns
        .create(body)
        .pipe(
          takeUntilDestroyed(this.destroyRef),
          finalize(() => this.finishSave(generation))
        )
        .subscribe({
          next: (created) => {
            if (generation !== this.saveGeneration) {
              return;
            }

            this.toast.showSuccess('Campaign created as Draft.');

            void this.router.navigate([
              '/owner/campaigns',
              created.id,
              'edit',
            ]);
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
      this.finishSave(generation);

      return;
    }

    this.ownerCampaigns
      .update(id, body)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.finishSave(generation))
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
      goal: '',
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
      goal: goalToString(campaign.goal),
      durationDays: campaign.durationDays,
    });

    if ((EDITABLE_STATUSES as readonly string[]).includes(campaign.status)) {
      this.form.enable({ emitEvent: false });
    } else {
      this.form.disable({ emitEvent: false });
    }

    this.form.markAsPristine();
    this.form.markAsUntouched();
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

  /**
   * Runs when a save request ends (success, error or cancel). Enabling an
   * already-enabled form re-runs every validator and wipes the `server`
   * errors that handleSaveError just applied, so only enable a form that is
   * still disabled.
   */
  private finishSave(generation: number): void {
    if (generation !== this.saveGeneration) {
      return;
    }

    this.saving.set(false);

    if (this.isEditable() && this.form.disabled) {
      this.form.enable({ emitEvent: false });
    }
  }

  private handleSaveError(err: unknown): void {
    const parsed = parseProblemDetails(err);

    // Re-enable the form before applying server-side field errors.
    if (this.isEditable()) {
      this.form.enable({ emitEvent: false });
    }

    applyFieldErrors(this.form, parsed.fieldErrors);
    this.formError.set(parsed.detail);
  }

  private extractUploadError(err: unknown): string {
    if (err instanceof HttpErrorResponse) {
      if (typeof err.error === 'string' && err.error.trim()) {
        return err.error.trim();
      }
    }

    return parseProblemDetails(err).detail;
  }
}
