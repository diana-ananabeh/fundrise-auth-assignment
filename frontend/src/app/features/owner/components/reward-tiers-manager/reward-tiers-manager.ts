import { NgTemplateOutlet } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import {
  takeUntilDestroyed,
  toObservable,
  toSignal,
} from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { Subscription, finalize } from 'rxjs';

import { applyFieldErrors, parseProblemDetails } from '../../../../core/errors';
import { LanguageService } from '../../../../core/i18n/language.service';
import type {
  CampaignDetailsResponse,
  CampaignDetailsTierResponse,
} from '../../../../core/models/campaign.models';
import type { CampaignStatus } from '../../../../core/models/campaign-status';
import { ToastService } from '../../../../core/toast/toast.service';
import { ConfirmDialogComponent } from '../../../../shared/ui/confirm-dialog/confirm-dialog';
import { StateMessageComponent } from '../../../../shared/ui/state-message/state-message';
import { CampaignService } from '../../../campaigns/services/campaign.service';
import {
  OwnerRewardTierService,
  type RewardTierWriteRequest,
} from '../../services/owner-reward-tier.service';
import {
  formatMoneyUsd,
  monetaryPrecisionValidator,
  moneyToString,
  positiveMoneyValidator,
} from '../../validators/money.validators';
import { noWhitespaceOnly } from '../../validators/text.validators';

export const MAX_REWARD_TIERS = 5;

const EDITABLE_STATUSES: readonly CampaignStatus[] = ['Draft', 'Rejected'];
const MAX_CLAIM_LIMIT = 2_147_483_647;

type LoadState = 'loading' | 'ready' | 'error' | 'forbidden' | 'not-found';

type EditorState =
  | { readonly kind: 'create' }
  | { readonly kind: 'edit'; readonly tierId: number }
  | null;

function claimLimitValidator(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const value = control.value;

    if (value === null || value === undefined) {
      return null;
    }

    const raw = String(value).trim();

    if (raw === '') {
      return null;
    }

    if (/^-\d+(\.\d+)?$/.test(raw)) {
      return { min: { min: 1, actual: raw } };
    }

    if (!/^\d+$/.test(raw)) {
      return { integer: true };
    }

    const num = Number(raw);

    if (num < 1) {
      return { min: { min: 1, actual: raw } };
    }

    if (num > MAX_CLAIM_LIMIT) {
      return { max: { max: MAX_CLAIM_LIMIT, actual: raw } };
    }

    return null;
  };
}

@Component({
  selector: 'app-reward-tiers-manager',
  standalone: true,
  imports: [
    NgTemplateOutlet,
    ReactiveFormsModule,
    StateMessageComponent,
    ConfirmDialogComponent,
  ],
  templateUrl: './reward-tiers-manager.html',
  styleUrl: './reward-tiers-manager.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RewardTiersManagerComponent {
  readonly i18n = inject(LanguageService);

  private readonly fb = inject(FormBuilder);
  private readonly campaigns = inject(CampaignService);
  private readonly tiersApi = inject(OwnerRewardTierService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  readonly campaignId = input.required<number>();
  readonly tiersChanged = output<readonly CampaignDetailsTierResponse[]>();

  readonly maxTiers = MAX_REWARD_TIERS;

  readonly loadState = signal<LoadState>('loading');
  readonly loadError = signal('');
  readonly refreshing = signal(false);
  readonly listError = signal('');
  readonly stale = signal(false);

  readonly tiers = signal<readonly CampaignDetailsTierResponse[]>([]);
  readonly campaignStatus = signal<CampaignStatus | null>(null);

  readonly editor = signal<EditorState>(null);
  readonly saving = signal(false);
  readonly formError = signal('');

  readonly deleteTarget = signal<CampaignDetailsTierResponse | null>(null);
  readonly deleting = signal(false);
  readonly deleteError = signal('');

  readonly tierCount = computed(() => this.tiers().length);
  readonly atLimit = computed(() => this.tierCount() >= MAX_REWARD_TIERS);

  readonly editable = computed(() => {
    const status = this.campaignStatus();

    return status !== null && EDITABLE_STATUSES.includes(status);
  });

  readonly busy = computed(() =>
    this.saving() || this.deleting() || this.refreshing(),
  );

  readonly canAdd = computed(() =>
    this.loadState() === 'ready' &&
    this.editable() &&
    !this.stale() &&
    !this.atLimit() &&
    this.editor() === null &&
    !this.busy(),
  );

  readonly canMutate = computed(() =>
    this.editable() && !this.stale() && !this.busy(),
  );

  readonly createBlocked = computed(() =>
    this.editor()?.kind === 'create' && this.atLimit(),
  );

  readonly editingTier = computed(() => {
    const state = this.editor();

    return state?.kind === 'edit'
      ? this.tiers().find((tier) => tier.id === state.tierId) ?? null
      : null;
  });

  readonly editorTitle = computed(() =>
    this.i18n.t(
      this.editor()?.kind === 'edit'
        ? 'ownerRewards.editTitle'
        : 'ownerRewards.newTitle',
    ),
  );

  readonly deleteMessage = computed(() => {
    const target = this.deleteTarget();

    if (!target) {
      return '';
    }

    const base = this.i18n.format('ownerRewards.deleteMessage', {
      title: target.title,
    });

    return target.claimedCount > 0
      ? `${base} ${this.i18n.format('ownerRewards.claimedDelete', {
          count: target.claimedCount,
        })}`
      : base;
  });

  readonly form = this.fb.nonNullable.group({
    title: ['', [noWhitespaceOnly(), Validators.maxLength(150)]],
    description: ['', [Validators.maxLength(1000)]],
    minAmount: [
      '',
      [
        noWhitespaceOnly(),
        monetaryPrecisionValidator(),
        positiveMoneyValidator(),
      ],
    ],
    limit: ['', [claimLimitValidator()]],
  });

  private readonly limitText = toSignal(
    this.form.controls.limit.valueChanges,
    { initialValue: '' },
  );

  readonly limitBelowClaimed = computed(() => {
    const tier = this.editingTier();
    const raw = this.limitText().trim();

    return (
      tier !== null &&
      tier.claimedCount > 0 &&
      /^\d+$/.test(raw) &&
      Number(raw) < tier.claimedCount
    );
  });

  private loadGeneration = 0;
  private saveGeneration = 0;
  private deleteGeneration = 0;
  private loadSub: Subscription | null = null;

  constructor() {
    toObservable(this.campaignId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((id) => this.onCampaignChanged(id));

    this.destroyRef.onDestroy(() => this.loadSub?.unsubscribe());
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

  displayAmount(tier: CampaignDetailsTierResponse): string {
    return formatMoneyUsd(
      tier.minAmountExact ?? moneyToString(tier.minAmount),
    );
  }

  claimedPercent(tier: CampaignDetailsTierResponse): number {
    if (tier.limit === null || tier.limit <= 0) {
      return 0;
    }

    return Math.min(
      100,
      Math.round((tier.claimedCount / tier.limit) * 100),
    );
  }

  retryLoad(): void {
    this.startLoad(this.campaignId(), true);
  }

  retryRefresh(): void {
    this.startLoad(this.campaignId(), false);
  }

  openCreate(): void {
    if (!this.canAdd()) {
      return;
    }

    this.resetForm();
    this.editor.set({ kind: 'create' });
  }

  openEdit(tier: CampaignDetailsTierResponse): void {
    if (!this.canMutate() || this.editor() !== null) {
      return;
    }

    this.resetForm({
      title: tier.title,
      description: tier.description,
      minAmount: tier.minAmountExact ?? moneyToString(tier.minAmount),
      limit: tier.limit === null ? '' : String(tier.limit),
    });

    this.editor.set({ kind: 'edit', tierId: tier.id });
  }

  cancelEditor(): void {
    if (this.saving()) {
      return;
    }

    this.closeEditor();
  }

  isEditing(tier: CampaignDetailsTierResponse): boolean {
    const state = this.editor();

    return state?.kind === 'edit' && state.tierId === tier.id;
  }

  onSubmit(): void {
    const state = this.editor();

    if (!state || this.saving() || !this.editable()) {
      return;
    }

    if (this.stale()) {
      this.formError.set(this.i18n.t('ownerRewards.staleMessage'));
      return;
    }

    if (state.kind === 'create' && this.atLimit()) {
      this.formError.set(
        this.i18n.format('ownerRewards.limitMessage', {
          max: MAX_REWARD_TIERS,
        }),
      );
      return;
    }

    this.form.markAllAsTouched();

    if (this.form.invalid) {
      this.formError.set(this.i18n.t('ownerRewards.fixFields'));
      return;
    }

    const campaignId = this.campaignId();
    const raw = this.form.getRawValue();
    const limitText = raw.limit.trim();

    const body: RewardTierWriteRequest = {
      title: raw.title.trim(),
      description: raw.description.trim(),
      minAmount: raw.minAmount.trim(),
      limit: limitText === '' ? null : Number(limitText),
    };

    this.saving.set(true);
    this.formError.set('');
    this.saveGeneration += 1;

    const generation = this.saveGeneration;

    const request$ = state.kind === 'create'
      ? this.tiersApi.create(campaignId, body)
      : this.tiersApi.update(campaignId, state.tierId, body);

    request$
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          if (generation === this.saveGeneration) {
            this.saving.set(false);
          }
        }),
      )
      .subscribe({
        next: () => {
          if (generation !== this.saveGeneration) {
            return;
          }

          this.toast.showSuccess(
            this.i18n.t(
              state.kind === 'create'
                ? 'ownerRewards.added'
                : 'ownerRewards.saved',
            ),
          );

          this.closeEditor();
          this.startLoad(campaignId, false);
        },
        error: (err: unknown) => {
          if (generation === this.saveGeneration) {
            this.handleSaveError(err, campaignId);
          }
        },
      });
  }

  requestDelete(tier: CampaignDetailsTierResponse): void {
    if (!this.canMutate()) {
      return;
    }

    this.deleteError.set('');
    this.listError.set('');
    this.deleteTarget.set(tier);
  }

  cancelDelete(): void {
    if (this.deleting()) {
      return;
    }

    this.deleteTarget.set(null);
    this.deleteError.set('');
  }

  confirmDelete(): void {
    const target = this.deleteTarget();

    if (!target || this.deleting() || !this.editable()) {
      return;
    }

    if (this.stale()) {
      this.deleteError.set(this.i18n.t('ownerRewards.staleMessage'));
      return;
    }

    const campaignId = this.campaignId();

    this.deleting.set(true);
    this.deleteError.set('');
    this.deleteGeneration += 1;

    const generation = this.deleteGeneration;

    this.tiersApi
      .delete(campaignId, target.id)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          if (generation === this.deleteGeneration) {
            this.deleting.set(false);
          }
        }),
      )
      .subscribe({
        next: () => {
          if (generation !== this.deleteGeneration) {
            return;
          }

          this.deleteTarget.set(null);
          this.toast.showSuccess(
            this.i18n.t('ownerRewards.deleted'),
          );

          if (this.isEditing(target)) {
            this.closeEditor();
          }

          this.startLoad(campaignId, false);
        },
        error: (err: unknown) => {
          if (generation !== this.deleteGeneration) {
            return;
          }

          this.deleteError.set(parseProblemDetails(err).detail);
          this.deleting.set(false);

          if (this.shouldResync(err)) {
            this.startLoad(campaignId, false);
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

    if (errors['server']) {
      return String(errors['server']);
    }

    if (errors['required']) {
      return this.i18n.t('ownerRewards.required');
    }

    if (errors['maxlength']) {
      return this.i18n.format('ownerRewards.maxLength', {
        max: errors['maxlength'].requiredLength,
      });
    }

    if (errors['monetary']) {
      return this.i18n.t('ownerRewards.monetary');
    }

    if (errors['integer']) {
      return this.i18n.t('ownerRewards.integer');
    }

    if (errors['min']) {
      return this.i18n.t(
        name === 'minAmount'
          ? 'ownerRewards.positiveAmount'
          : 'ownerRewards.positiveLimit',
      );
    }

    if (errors['max']) {
      return this.i18n.format('ownerRewards.maxLimit', {
        max: MAX_CLAIM_LIMIT.toLocaleString('en-US'),
      });
    }

    return this.i18n.t('ownerRewards.invalid');
  }

  private onCampaignChanged(id: number): void {
    this.saveGeneration += 1;
    this.deleteGeneration += 1;
    this.saving.set(false);
    this.deleting.set(false);
    this.deleteTarget.set(null);
    this.deleteError.set('');
    this.listError.set('');
    this.stale.set(false);
    this.tiers.set([]);
    this.campaignStatus.set(null);
    this.closeEditor();

    this.startLoad(id, true);
  }

  private startLoad(campaignId: number, initial: boolean): void {
    this.loadSub?.unsubscribe();
    this.loadGeneration += 1;

    const generation = this.loadGeneration;

    if (initial) {
      this.loadState.set('loading');
      this.loadError.set('');
    } else {
      this.refreshing.set(true);
    }

    this.listError.set('');

    this.loadSub = this.campaigns
      .getDetails(campaignId, {
        skipErrorToast: true,
        exactMoney: true,
      })
      .subscribe({
        next: (details) => {
          if (generation === this.loadGeneration) {
            this.applyDetails(details);
          }
        },
        error: (err: unknown) => {
          if (generation !== this.loadGeneration) {
            return;
          }

          this.refreshing.set(false);

          if (initial || this.loadState() !== 'ready') {
            this.handleLoadError(err);
          } else {
            this.stale.set(true);
            this.listError.set(
              parseProblemDetails(err).detail ||
              this.i18n.t('ownerRewards.refreshError'),
            );
          }
        },
      });
  }

  private applyDetails(details: CampaignDetailsResponse): void {
    this.refreshing.set(false);
    this.listError.set('');
    this.stale.set(false);
    this.campaignStatus.set(details.status);
    this.tiers.set([...details.rewardTiers]);
    this.loadState.set('ready');
    this.tiersChanged.emit(this.tiers());

    const editor = this.editor();

    if (!this.editable() && editor !== null) {
      const message = this.formError();

      this.closeEditor();

      if (message) {
        this.toast.showError(message);
      }
    } else if (
      editor?.kind === 'edit' &&
      !this.tiers().some((tier) => tier.id === editor.tierId)
    ) {
      const message = this.formError() ||
        this.i18n.t('ownerRewards.editingGone');

      this.closeEditor();
      this.toast.showError(message);
    }

    const target = this.deleteTarget();

    if (
      target !== null &&
      !this.deleting() &&
      (
        !this.editable() ||
        !this.tiers().some((tier) => tier.id === target.id)
      )
    ) {
      const message = this.deleteError();

      this.deleteTarget.set(null);
      this.deleteError.set('');

      if (message) {
        this.toast.showError(message);
      }
    }
  }

  private handleLoadError(err: unknown): void {
    const http = err instanceof HttpErrorResponse ? err : null;
    const parsed = parseProblemDetails(err);

    if (http?.status === 403) {
      this.loadState.set('forbidden');
      this.loadError.set(
        parsed.detail || this.i18n.t('ownerRewards.forbidden'),
      );
      return;
    }

    if (http?.status === 401) {
      this.loadState.set('forbidden');
      this.loadError.set(this.i18n.t('ownerRewards.signIn'));
      return;
    }

    if (http?.status === 404) {
      this.loadState.set('not-found');
      this.loadError.set(
        parsed.detail || this.i18n.t('ownerRewards.notFoundMessage'),
      );
      return;
    }

    this.loadState.set('error');
    this.loadError.set(parsed.detail);
  }

  private handleSaveError(err: unknown, campaignId: number): void {
    const parsed = parseProblemDetails(err);

    applyFieldErrors(this.form, parsed.fieldErrors);
    this.formError.set(parsed.detail);

    if (
      Object.keys(parsed.fieldErrors).length === 0 &&
      this.shouldResync(err)
    ) {
      this.startLoad(campaignId, false);
    }
  }

  private shouldResync(err: unknown): boolean {
    return (
      err instanceof HttpErrorResponse &&
      [400, 403, 404, 409].includes(err.status)
    );
  }

  private resetForm(
    value: {
      title: string;
      description: string;
      minAmount: string;
      limit: string;
    } = {
      title: '',
      description: '',
      minAmount: '',
      limit: '',
    },
  ): void {
    this.form.reset(value);
    this.form.markAsPristine();
    this.form.markAsUntouched();
    this.formError.set('');
  }

  private closeEditor(): void {
    this.editor.set(null);
    this.resetForm();
  }
}