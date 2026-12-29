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
  type OnChanges,
  type SimpleChanges,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';

import { environment } from '../../../../../environments/environment';
import { AuthService } from '../../../../core/auth/auth.service';
import { applyFieldErrors, parseProblemDetails } from '../../../../core/errors';
import type { CampaignDetailsResponse } from '../../../../core/models/campaign.models';
import { PledgesService } from '../../services/pledges.service';

@Component({
  selector: 'app-back-campaign-panel',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './back-campaign-panel.html',
  styleUrl: './back-campaign-panel.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(window:pageshow)': 'onPageShow($event)',
  },
})
export class BackCampaignPanel implements OnChanges {
  protected readonly auth = inject(AuthService);

  private readonly pledgesService = inject(PledgesService);
  private readonly destroyRef = inject(DestroyRef);

  readonly campaign = input.required<CampaignDetailsResponse>();
  readonly refreshing = input(false);
  readonly refreshError = input('');
  readonly refreshRequested = output<void>();

  readonly submitting = signal(false);
  readonly redirecting = signal(false);
  readonly errorMessage = signal('');

  readonly isLive = computed(() => this.campaign().status === 'Live');

  readonly isOwnCampaign = computed(
    () => this.auth.isLoggedIn() && this.auth.session()?.id === this.campaign().ownerId,
  );

  readonly canBack = computed(() => {
    const role = this.auth.role();

    return (
      this.isLive() &&
      this.auth.isLoggedIn() &&
      (role === 'Backer' || role === 'CampaignOwner') &&
      !this.isOwnCampaign()
    );
  });

  readonly needsRefresh = computed(() => this.refreshing() || !!this.refreshError());

  readonly form = new FormGroup({
    amount: new FormControl<number | null>(null, this.amountValidators(0.01)),
    rewardTierId: new FormControl<number | null>(null),
  });

  readonly selectedRewardTierId = toSignal(
    this.form.controls.rewardTierId.valueChanges,
    { initialValue: this.form.controls.rewardTierId.value },
  );

  canSelectTier(tierId: number): boolean {
    return this.canSelectReward() && this.isRewardAvailable(tierId);
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (!changes['campaign'] || changes['campaign'].firstChange) {
      return;
    }

    const tierId = this.form.controls.rewardTierId.value;

    if (tierId !== null) {
      if (!this.isRewardAvailable(tierId)) {
        this.form.controls.rewardTierId.setValue(null);

        this.errorMessage.set(
          'The selected reward is no longer available. Please review your pledge before continuing.',
        );
      }
    }

    this.updateAmountValidators();
  }

  onPageShow(event: PageTransitionEvent): void {
    if (!event.persisted || !this.redirecting()) {
      return;
    }

    this.redirecting.set(false);
    this.submitting.set(false);
    this.form.enable();

    this.requestRefresh();
  }

  readonly canSelectReward = computed(
    () =>
      this.canBack() &&
      !this.submitting() &&
      !this.redirecting() &&
      !this.needsRefresh(),
  );

  selectReward(tierId: number | null): void {
    this.auth.checkExpiry();

    if (!this.canSelectReward()) {
      return;
    }

    if (tierId !== null && !this.isRewardAvailable(tierId)) {
      return;
    }

    this.form.controls.rewardTierId.setValue(tierId);
    this.onTierChange();
  }

  onTierChange(): void {
    this.errorMessage.set('');
    this.updateAmountValidators();

    const tierId = this.form.controls.rewardTierId.value;
    const tier = this.campaign().rewardTiers.find(
      (item) => item.id === tierId,
    );

    const amount = this.form.controls.amount;

    if (tier && (amount.value === null || amount.value < tier.minAmount)) {
      amount.setValue(tier.minAmount);
    }
  }

  private isRewardAvailable(tierId: number): boolean {
    const tier = this.campaign().rewardTiers.find((item) => item.id === tierId);

    return !!tier && (tier.placesLeft === null || tier.placesLeft > 0);
  }

  private amountValidators(minimum: number) {
    return [
      Validators.required,
      Validators.min(minimum),
      Validators.pattern(/^\d+(\.\d{1,2})?$/),
    ];
  }

  private updateAmountValidators(): void {
    const tierId = this.form.controls.rewardTierId.value;

    const tier = this.campaign().rewardTiers.find((item) => item.id === tierId);

    const minimum = Math.max(0.01, tier?.minAmount ?? 0.01);
    const amountControl = this.form.controls.amount;

    amountControl.setValidators(this.amountValidators(minimum));

    amountControl.updateValueAndValidity();
  }

  submit(): void {
    this.auth.checkExpiry();

    if (!this.canBack() || this.submitting() || this.redirecting() || this.needsRefresh()) {
      return;
    }

    this.errorMessage.set('');
    this.updateAmountValidators();

    const { amount, rewardTierId } = this.form.getRawValue();

    if (this.form.invalid || amount === null) {
      this.form.markAllAsTouched();
      return;
    }

    if (rewardTierId !== null) {
      if (!this.isRewardAvailable(rewardTierId)) {
        this.errorMessage.set('This reward tier is no longer available.');

        this.requestRefresh();
        return;
      }
    }

    this.submitting.set(true);
    this.form.disable();

    this.pledgesService
      .createPledge({
        campaignId: this.campaign().id,
        amount,
        rewardTierId,
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          this.submitting.set(false);

          if (!this.redirecting() && this.form.disabled) {
            this.form.enable();
          }
        }),
      )
      .subscribe({
        next: (response) => {
          if (!this.isValidApprovalUrl(response.approvalUrl)) {
            this.errorMessage.set('Invalid PayPal approval URL.');
            return;
          }

          this.redirecting.set(true);

          try {
            window.location.assign(response.approvalUrl);
          } catch {
            this.redirecting.set(false);
            this.errorMessage.set('Unable to redirect to PayPal.');
          }
        },

        error: (error: unknown) => {
          const parsed = parseProblemDetails(error);

          this.form.enable();
          this.errorMessage.set(parsed.detail);

          applyFieldErrors(this.form, parsed.fieldErrors);

          if (
            error instanceof HttpErrorResponse &&
            (error.status === 409 ||
              error.status === 404 ||
              error.status === 403 ||
              (error.status === 400 && Object.keys(parsed.fieldErrors).length === 0))
          ) {
            this.requestRefresh();
          }
        },
      });
  }

  requestRefresh(): void {
    if (!this.refreshing()) {
      this.refreshRequested.emit();
    }
  }

  private isValidApprovalUrl(value: string): boolean {
    try {
      const url = new URL(value);

      return (
        url.protocol === 'https:' &&
        url.hostname === environment.paypalApprovalHost &&
        url.port === '' &&
        url.username === '' &&
        url.password === ''
      );
    } catch {
      return false;
    }
  }
}
