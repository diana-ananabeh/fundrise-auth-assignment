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

import { applyFieldErrors, parseProblemDetails } from '../../../../core/errors';
import { LanguageService } from '../../../../core/i18n/language.service';
import { resolveApiAssetUrl } from '../../../../core/models/api-helpers';
import type { CampaignResponse } from '../../../../core/models/campaign.models';
import type { CampaignStatus } from '../../../../core/models/campaign-status';
import type { CategoryResponse } from '../../../../core/models/category.models';
import { ToastService } from '../../../../core/toast/toast.service';
import { StateMessageComponent } from '../../../../shared/ui/state-message/state-message';
import { CategoryService } from '../../../campaigns/services/category.service';
import { RewardTiersManagerComponent } from '../../components/reward-tiers-manager/reward-tiers-manager';
import { noWhitespaceOnly } from '../../validators/text.validators';
import {
  OwnerCampaignService,
  type CampaignWriteRequest,
} from '../../services/owner-campaign.service';
import type { SuggestedRewardTier } from '../../../../core/models/ai.models';
import { OwnerAiService } from '../../services/owner-ai.service';
import { OwnerRewardTierService } from '../../services/owner-reward-tier.service';

type PageMode = 'create' | 'edit';
type LoadState = 'loading' | 'ready' | 'error' | 'forbidden' | 'not-found';

const EDITABLE_STATUSES: readonly CampaignStatus[] = ['Draft', 'Rejected'];

function integerValidator(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const value = control.value;

    if (value === null || value === undefined || value === '') {
      return null;
    }

    const num = Number(value);

    return !Number.isFinite(num) || !Number.isInteger(num) ? { integer: true } : null;
  };
}

const MONEY_PATTERN = /^\d+(\.\d+)?$/;

/**
 * Match backend PrecisionScale(18, 2, ignoreTrailingZeros: true).
 * Validate the original text to avoid JavaScript number rounding.
 */
function monetaryPrecisionValidator(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const value = control.value;

    if (value === null || value === undefined || value === '') {
      return null;
    }

    const raw = String(value).trim();

    if (raw === '') {
      return null;
    }

    if (!MONEY_PATTERN.test(raw)) {
      return { monetary: true };
    }

    const [intPart, fracPart = ''] = raw.split('.');
    const effectiveFractionDigits = fracPart.replace(/0+$/, '').length;
    const integerDigits = intPart.replace(/^0+(?=\d)/, '').length;

    return effectiveFractionDigits > 2 || integerDigits > 16 ? { monetary: true } : null;
  };
}

function positiveMoneyValidator(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const value = control.value;

    if (value === null || value === undefined || value === '') {
      return null;
    }

    const raw = String(value).trim();

    if (!MONEY_PATTERN.test(raw)) {
      return null;
    }

    return /[1-9]/.test(raw) ? null : { min: { min: 0.01, actual: raw } };
  };
}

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
  imports: [ReactiveFormsModule, RouterLink, StateMessageComponent, RewardTiersManagerComponent],
  templateUrl: './campaign-form.html',
  styleUrl: './campaign-form.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CampaignFormPage implements OnInit {
  readonly i18n = inject(LanguageService);

  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly ownerCampaigns = inject(OwnerCampaignService);
  private readonly categoriesApi = inject(CategoryService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly aiApi = inject(OwnerAiService);
  private readonly tiersApi = inject(OwnerRewardTierService);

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

  readonly aiIdea = signal('');
  readonly aiTone = signal('Inspiring');
  readonly aiGenerating = signal(false);
  readonly aiError = signal('');
  readonly aiSuggestedTiers = this.aiApi.suggestedTiers;
  readonly addingAiTierIndex = signal<number | null>(null);
  readonly tiersRefreshKey = signal(0);

  private loadGeneration = 0;
  private saveGeneration = 0;
  private uploadGeneration = 0;

  readonly isEditable = computed(() => {
    if (this.mode() === 'create') {
      return true;
    }

    const status = this.status();

    return status !== null && EDITABLE_STATUSES.includes(status);
  });

  readonly pageTitle = computed(() =>
    this.i18n.t(this.mode() === 'create' ? 'ownerForm.createTitle' : 'ownerForm.editTitle'),
  );

  readonly coverPreviewUrl = computed(() => resolveApiAssetUrl(this.coverUrl()));

  readonly canGenerateAi = computed(() => {
    const trimmed = this.aiIdea().trim();
    return (
      this.isEditable() &&
      !this.aiGenerating() &&
      !this.saving() &&
      trimmed.length >= 3 &&
      trimmed.length <= 120
    );
  });

  readonly form = this.fb.nonNullable.group({
    title: ['', [noWhitespaceOnly(), Validators.maxLength(200)]],
    summary: ['', [noWhitespaceOnly(), Validators.maxLength(500)]],
    story: ['', [noWhitespaceOnly()]],
    categoryId: [0 as number, [Validators.required, Validators.min(1)]],
    goal: ['', [noWhitespaceOnly(), monetaryPrecisionValidator(), positiveMoneyValidator()]],
    durationDays: [
      30,
      [Validators.required, integerValidator(), Validators.min(7), Validators.max(60)],
    ],
  });

  ngOnInit(): void {
    this.categoriesApi
      .getAll()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        catchError(() => {
          this.categoriesError.set(this.i18n.t('ownerForm.categoriesError'));
          return of([] as CategoryResponse[]);
        }),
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
            this.aiApi.syncForCampaign(null);

            return EMPTY;
          }

          const id = Number(rawId);

          if (!Number.isInteger(id) || id <= 0) {
            this.mode.set('edit');
            this.loadState.set('not-found');
            this.loadError.set(this.i18n.t('ownerForm.invalidAddress'));

            return EMPTY;
          }
          this.aiApi.syncForCampaign(id);

          this.mode.set('edit');
          this.campaignId.set(id);
          this.loadState.set('loading');
          this.loadError.set('');

          return this.ownerCampaigns.getById(id).pipe(
            tap((campaign) => {
              if (generation === this.loadGeneration) {
                this.applyCampaign(campaign);
              }
            }),
            catchError((err: unknown) => {
              if (generation === this.loadGeneration) {
                this.handleLoadError(err);
              }

              return EMPTY;
            }),
          );
        }),
      )
      .subscribe();
  }

  statusLabel(status: CampaignStatus | null): string {
    if (status === null) {
      return '';
    }

    if (this.i18n.lang() === 'en') {
      return status;
    }

    const key = `shared.status.${status}`;
    const label = this.i18n.t(key);

    return label === key ? status : label;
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
        }),
      )
      .subscribe({
        next: (imageUrl) => {
          if (generation !== this.uploadGeneration) {
            return;
          }

          this.coverUrl.set(imageUrl);
          this.toast.showSuccess(this.i18n.t('ownerForm.coverUploaded'));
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
      this.formError.set(this.i18n.t('ownerForm.fixFields'));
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
          finalize(() => this.finishSave(generation)),
        )
        .subscribe({
          next: (created) => {
            if (generation !== this.saveGeneration) {
              return;
            }

            this.aiApi.retainTiersForCampaign(created.id);
            this.toast.showSuccess(this.i18n.t('ownerForm.created'));

            void this.router.navigate(['/owner/campaigns', created.id, 'edit']);
          },
          error: (err: unknown) => {
            if (generation === this.saveGeneration) {
              this.handleSaveError(err);
            }
          },
        });

      return;
    }

    const id = this.campaignId();

    if (id === null) {
      this.finishSave(generation);
      return;
    }

    this.ownerCampaigns
      .update(id, body)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.finishSave(generation)),
      )
      .subscribe({
        next: (updated) => {
          if (generation !== this.saveGeneration) {
            return;
          }

          this.applyCampaign(updated);
          this.toast.showSuccess(this.i18n.t('ownerForm.saved'));
        },
        error: (err: unknown) => {
          if (generation === this.saveGeneration) {
            this.handleSaveError(err);
          }
        },
      });
  }

  controlInvalid(name: keyof typeof this.form.controls): boolean {
    const control = this.form.controls[name];

    return control.invalid && (control.touched || control.dirty);
  }

  controlError(name: keyof typeof this.form.controls): string {
    const errors = this.form.controls[name].errors;

    if (!errors) {
      return '';
    }

    // Preserve messages supplied by the backend.
    if (errors['server']) {
      return String(errors['server']);
    }

    if (errors['required']) {
      return this.i18n.t('ownerForm.required');
    }

    if (errors['maxlength']) {
      return this.i18n.format('ownerForm.maxLength', {
        max: errors['maxlength'].requiredLength,
      });
    }

    if (errors['integer']) {
      return this.i18n.t('ownerForm.integer');
    }

    if (errors['monetary']) {
      return this.i18n.t('ownerForm.monetary');
    }

    if (errors['min']) {
      if (name === 'goal') {
        return this.i18n.t('ownerForm.positiveGoal');
      }

      if (name === 'durationDays') {
        return this.i18n.t('ownerForm.durationRange');
      }

      if (name === 'categoryId') {
        return this.i18n.t('ownerForm.categoryRequired');
      }

      return this.i18n.t('ownerForm.tooSmall');
    }

    if (errors['max']) {
      return this.i18n.t('ownerForm.durationRange');
    }

    return this.i18n.t('ownerForm.invalid');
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

    if (EDITABLE_STATUSES.includes(campaign.status)) {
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
      this.loadError.set(parsed.detail || this.i18n.t('ownerForm.forbidden'));
      return;
    }

    if (http?.status === 404) {
      this.loadState.set('not-found');
      this.loadError.set(parsed.detail || this.i18n.t('ownerForm.notFoundMessage'));
      return;
    }

    if (http?.status === 401) {
      this.loadState.set('forbidden');
      this.loadError.set(this.i18n.t('ownerForm.signIn'));
      return;
    }

    this.loadState.set('error');
    this.loadError.set(parsed.detail);
  }

  private finishSave(generation: number): void {
    if (generation !== this.saveGeneration) {
      return;
    }

    this.saving.set(false);

    // Avoid revalidating an enabled form and clearing server errors.
    if (this.isEditable() && this.form.disabled) {
      this.form.enable({ emitEvent: false });
    }
  }

  private handleSaveError(err: unknown): void {
    const parsed = parseProblemDetails(err);

    if (this.isEditable()) {
      this.form.enable({ emitEvent: false });
    }

    applyFieldErrors(this.form, parsed.fieldErrors);
    this.formError.set(parsed.detail);
  }

  private extractUploadError(err: unknown): string {
    if (err instanceof HttpErrorResponse && typeof err.error === 'string' && err.error.trim()) {
      return err.error.trim();
    }

    return parseProblemDetails(err).detail;
  }

  generateWithAi(): void {
    if (!this.canGenerateAi()) {
      return;
    }

    const allCategories = this.categories();
    const selectedCategoryId = Number(this.form.controls.categoryId.value);
    const selectedCategory = allCategories.find((c) => c.id === selectedCategoryId);

    const rawGoal = this.form.controls.goal.value.trim();
    const parsedGoal = rawGoal !== '' ? Number(rawGoal) : null;
    const targetAmount =
      parsedGoal !== null && Number.isFinite(parsedGoal) && parsedGoal >= 50 ? parsedGoal : null;

    this.aiGenerating.set(true);
    this.aiError.set('');

    this.aiApi
      .generateDraft({
        ideaSummary: this.aiIdea().trim(),
        categoryName: selectedCategory?.name ?? null,
        targetAmount,
        tone: this.aiTone(),
        availableCategories: allCategories.map((c) => c.name),
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.aiGenerating.set(false)),
      )
      .subscribe({
        next: (draft) => {
          const matchedCategory = draft.suggestedCategoryName
            ? allCategories.find(
                (c) =>
                  c.name.trim().toLowerCase() === draft.suggestedCategoryName!.trim().toLowerCase(),
              )
            : undefined;

          this.form.patchValue({
            title: draft.suggestedTitle.slice(0, 200),
            summary: draft.suggestedShortTagline.slice(0, 500),
            story: draft.suggestedDescription,
            goal: goalToString(draft.recommendedGoalAmount),
            ...(matchedCategory ? { categoryId: matchedCategory.id } : {}),
          });

          this.form.markAllAsTouched();
          this.aiApi.setSuggestedTiers(draft.suggestedRewardTiers ?? []);
          this.toast.showSuccess(this.i18n.t('ownerForm.aiApplied'));
        },
        error: (err: unknown) => {
          this.aiError.set(parseProblemDetails(err).detail);
        },
      });
  }

  applySuggestedTier(tier: SuggestedRewardTier, index: number): void {
    const id = this.campaignId();

    if (id === null || !this.isEditable() || this.addingAiTierIndex() !== null) {
      return;
    }

    this.addingAiTierIndex.set(index);
    this.aiError.set('');

    const deliveryNote = this.i18n.format('ownerForm.aiTierDelivery', {
      days: tier.estimatedDeliveryDays,
    });
    const fullDescription = `${tier.description.trim()} (${deliveryNote})`.slice(0, 1000);

    this.tiersApi
      .create(id, {
        title: tier.title.slice(0, 150),
        description: fullDescription,
        minAmount: goalToString(tier.minimumPledgeAmount),
        limit: null,
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.addingAiTierIndex.set(null)),
      )
      .subscribe({
        next: () => {
          this.aiApi.removeSuggestedTierAt(index);
          this.tiersRefreshKey.update((k) => k + 1);
          this.toast.showSuccess(this.i18n.t('ownerForm.aiTierAdded'));
        },
        error: (err: unknown) => {
          this.aiError.set(parseProblemDetails(err).detail);
        },
      });
  }
}
