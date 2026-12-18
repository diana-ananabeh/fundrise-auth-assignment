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

/** Backend rule (RewardTierService.CreateAsync): at most 5 tiers per campaign. */
export const MAX_REWARD_TIERS = 5;

/**
 * Backend rule (CampaignTransitions.IsEditable): tiers can be added, edited
 * and deleted only while the campaign is Draft or Rejected. The status comes
 * from GET /api/campaigns/{id}/details, so it is never guessed from the page.
 */
const EDITABLE_STATUSES: readonly CampaignStatus[] = ['Draft', 'Rejected'];

/** RewardTier.Limit is a 32-bit int on the backend. */
const MAX_CLAIM_LIMIT = 2_147_483_647;

const LIMIT_MESSAGE = `A campaign can have at most ${MAX_REWARD_TIERS} reward tiers. Delete a tier to add another.`;

const STALE_MESSAGE =
  'The reward tiers could not be refreshed, so they may be out of date. Retry the refresh before making changes.';

type LoadState = 'loading' | 'ready' | 'error' | 'forbidden' | 'not-found';

type EditorState =
  | { readonly kind: 'create' }
  | { readonly kind: 'edit'; readonly tierId: number }
  | null;

/**
 * Maximum claims: blank means unlimited, otherwise a positive whole number.
 * Zero, negative values, decimals and exponent notation are rejected.
 */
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

/**
 * FE-18 / FR-09 reward tiers manager.
 *
 * Reusable: give it a campaignId and it loads the tiers from the campaign
 * details API, then lets the owner add, edit and delete them through the
 * reward tier API. Every business rule (5-tier cap, Draft/Rejected only,
 * claimed tiers cannot be deleted, ownership) is enforced by the backend;
 * this component only mirrors the rules it needs to enable or disable
 * controls and always shows the backend's own message when a call is refused.
 */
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
  private readonly fb = inject(FormBuilder);
  private readonly campaigns = inject(CampaignService);
  private readonly tiersApi = inject(OwnerRewardTierService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  /** Campaign whose reward tiers are managed. */
  readonly campaignId = input.required<number>();

  /** Emits the current tiers every time they are (re)loaded from the API. */
  readonly tiersChanged = output<readonly CampaignDetailsTierResponse[]>();

  readonly maxTiers = MAX_REWARD_TIERS;

  readonly loadState = signal<LoadState>('loading');
  readonly loadError = signal('');
  /** Background reload (after save / delete) in progress. */
  readonly refreshing = signal(false);
  /** Error from a background reload or a refused delete outside the dialog. */
  readonly listError = signal('');
  /**
   * The last background reload failed, so the list may be outdated. Add, edit
   * and delete stay disabled until a reload succeeds.
   */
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

    return status != null && EDITABLE_STATUSES.includes(status);
  });

  readonly busy = computed(
    () => this.saving() || this.deleting() || this.refreshing()
  );

  readonly canAdd = computed(
    () =>
      this.loadState() === 'ready' &&
      this.editable() &&
      !this.stale() &&
      !this.atLimit() &&
      this.editor() === null &&
      !this.busy()
  );

  /** Row actions (edit / delete) are available. */
  readonly canMutate = computed(
    () => this.editable() && !this.stale() && !this.busy()
  );

  /** The creation form is open but the tier cap was reached meanwhile. */
  readonly createBlocked = computed(
    () => this.editor()?.kind === 'create' && this.atLimit()
  );

  /** The tier currently being edited, from the latest loaded list. */
  readonly editingTier = computed(() => {
    const state = this.editor();

    return state?.kind === 'edit'
      ? (this.tiers().find((t) => t.id === state.tierId) ?? null)
      : null;
  });

  readonly editorTitle = computed(() =>
    this.editor()?.kind === 'edit' ? 'Edit reward tier' : 'New reward tier'
  );

  readonly deleteMessage = computed(() => {
    const target = this.deleteTarget();

    if (!target) {
      return '';
    }

    const base = `Delete the reward tier "${target.title}"? This cannot be undone.`;

    return target.claimedCount > 0
      ? `${base} It already has ${target.claimedCount} claimed, so the server may refuse to delete it.`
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

  private readonly limitText = toSignal(this.form.controls.limit.valueChanges, {
    initialValue: '',
  });

  /** Non-blocking hint: the new limit is below what backers already claimed. */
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

  /** Exact minimum amount as US dollars (no rounding through JS numbers). */
  displayAmount(tier: CampaignDetailsTierResponse): string {
    return formatMoneyUsd(tier.minAmountExact ?? moneyToString(tier.minAmount));
  }

  /** Share of a limited tier that backers already claimed, 0-100. */
  claimedPercent(tier: CampaignDetailsTierResponse): number {
    if (tier.limit === null || tier.limit <= 0) {
      return 0;
    }

    return Math.min(100, Math.round((tier.claimedCount / tier.limit) * 100));
  }

  /** Re-run the initial load (used by the error state's retry button). */
  retryLoad(): void {
    this.startLoad(this.campaignId(), true);
  }

  /** Re-run a background reload after a failed refresh. */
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
      this.formError.set(STALE_MESSAGE);
      return;
    }

    // Re-check the cap on submit, not only when the form was opened: a reload
    // may have shown more tiers since. The backend still has the final say.
    if (state.kind === 'create' && this.atLimit()) {
      this.formError.set(LIMIT_MESSAGE);
      return;
    }

    this.form.markAllAsTouched();

    if (this.form.invalid) {
      this.formError.set('Please fix the highlighted fields.');
      return;
    }

    const campaignId = this.campaignId();
    const raw = this.form.getRawValue();
    const limitText = raw.limit.trim();

    const body: RewardTierWriteRequest = {
      title: raw.title.trim(),
      // The backend trims the description and rejects null, so always send text.
      description: raw.description.trim(),
      minAmount: raw.minAmount.trim(),
      limit: limitText === '' ? null : Number(limitText),
    };

    this.saving.set(true);
    this.formError.set('');
    this.saveGeneration += 1;

    const generation = this.saveGeneration;

    const request$ =
      state.kind === 'create'
        ? this.tiersApi.create(campaignId, body)
        : this.tiersApi.update(campaignId, state.tierId, body);

    request$
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          if (generation === this.saveGeneration) {
            this.saving.set(false);
          }
        })
      )
      .subscribe({
        next: () => {
          if (generation !== this.saveGeneration) {
            return;
          }

          this.toast.showSuccess(
            state.kind === 'create'
              ? 'Reward tier added.'
              : 'Reward tier saved.'
          );
          this.closeEditor();
          this.startLoad(campaignId, false);
        },
        error: (err: unknown) => {
          if (generation !== this.saveGeneration) {
            return;
          }

          this.handleSaveError(err, campaignId);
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
      this.deleteError.set(STALE_MESSAGE);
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
        })
      )
      .subscribe({
        next: () => {
          if (generation !== this.deleteGeneration) {
            return;
          }

          this.deleteTarget.set(null);
          this.toast.showSuccess('Reward tier deleted.');

          if (this.isEditing(target)) {
            this.closeEditor();
          }

          this.startLoad(campaignId, false);
        },
        error: (err: unknown) => {
          if (generation !== this.deleteGeneration) {
            return;
          }

          // Keep the dialog open and show the backend's own message, e.g.
          // "A reward tier with claimed pledges cannot be deleted."
          this.deleteError.set(parseProblemDetails(err).detail);

          // finalize() runs after this handler; clear the flag now so a
          // reload that finishes immediately can see the request is over.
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
    const control = this.form.controls[name];

    if (!control.errors) {
      return '';
    }

    if (control.errors['server']) {
      return String(control.errors['server']);
    }

    if (control.errors['required']) {
      return 'This field is required.';
    }

    if (control.errors['maxlength']) {
      return `Must be at most ${control.errors['maxlength'].requiredLength} characters.`;
    }

    if (control.errors['monetary']) {
      return 'Minimum amount must have a valid monetary format (up to 2 decimal places).';
    }

    if (control.errors['integer']) {
      return 'Maximum claims must be a whole number. Leave it blank for unlimited.';
    }

    if (control.errors['min']) {
      return name === 'minAmount'
        ? 'Minimum amount must be greater than zero.'
        : 'Maximum claims must be greater than zero. Leave it blank for unlimited.';
    }

    if (control.errors['max']) {
      return `Maximum claims cannot exceed ${MAX_CLAIM_LIMIT.toLocaleString('en-US')}.`;
    }

    return 'Invalid value.';
  }

  private onCampaignChanged(id: number): void {
    // A different campaign invalidates everything in flight.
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

    // GET /api/campaigns/{id}/details stays the single source of tier data.
    this.loadSub = this.campaigns
      .getDetails(campaignId, { skipErrorToast: true, exactMoney: true })
      .subscribe({
        next: (details) => {
          if (generation !== this.loadGeneration) {
            return;
          }

          this.applyDetails(details);
        },
        error: (err: unknown) => {
          if (generation !== this.loadGeneration) {
            return;
          }

          this.refreshing.set(false);

          if (initial || this.loadState() !== 'ready') {
            this.handleLoadError(err);
          } else {
            // Keep the last list for reading, but stop all changes: it may be
            // out of date until a reload succeeds.
            this.stale.set(true);
            this.listError.set(
              parseProblemDetails(err).detail ||
                'Could not refresh the reward tiers.'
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
      // The campaign left Draft/Rejected while the editor was open.
      const message = this.formError();

      this.closeEditor();

      if (message) {
        this.toast.showError(message);
      }
    } else if (
      editor?.kind === 'edit' &&
      !this.tiers().some((t) => t.id === editor.tierId)
    ) {
      // The tier being edited no longer exists (deleted elsewhere or by an
      // earlier request): drop the editor and say why.
      const message =
        this.formError() || 'The reward tier you were editing no longer exists.';

      this.closeEditor();
      this.toast.showError(message);
    }

    const target = this.deleteTarget();

    if (
      target !== null &&
      !this.deleting() &&
      (!this.editable() || !this.tiers().some((t) => t.id === target.id))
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
        parsed.detail || 'You are not allowed to view this campaign.'
      );
      return;
    }

    if (http?.status === 401) {
      this.loadState.set('forbidden');
      this.loadError.set('Please sign in as a Campaign Owner to continue.');
      return;
    }

    if (http?.status === 404) {
      this.loadState.set('not-found');
      this.loadError.set(parsed.detail || 'Campaign not found.');
      return;
    }

    this.loadState.set('error');
    this.loadError.set(parsed.detail);
  }

  private handleSaveError(err: unknown, campaignId: number): void {
    const parsed = parseProblemDetails(err);

    // The form is never disabled while saving (a disabled group would clear
    // server errors on re-enable), so field errors can be applied directly.
    applyFieldErrors(this.form, parsed.fieldErrors);
    this.formError.set(parsed.detail);

    if (
      Object.keys(parsed.fieldErrors).length === 0 &&
      this.shouldResync(err)
    ) {
      // Tier count or campaign status changed under us: refresh both.
      this.startLoad(campaignId, false);
    }
  }

  /** 4xx business-rule refusals mean our copy of the data may be stale. */
  private shouldResync(err: unknown): boolean {
    return (
      err instanceof HttpErrorResponse &&
      [400, 403, 404, 409].includes(err.status)
    );
  }

  private resetForm(
    value: { title: string; description: string; minAmount: string; limit: string } = {
      title: '',
      description: '',
      minAmount: '',
      limit: '',
    }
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
