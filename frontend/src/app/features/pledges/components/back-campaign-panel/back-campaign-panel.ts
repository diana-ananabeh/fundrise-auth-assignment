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
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';

import { environment } from '../../../../../environments/environment';
import { AuthService } from '../../../../core/auth/auth.service';
import {
  applyFieldErrors,
  parseProblemDetails,
} from '../../../../core/errors';

import type {
  CampaignDetailsResponse,
} from '../../../../core/models/campaign.models';

import { PledgesService } from '../../services/pledges.service';

@Component({
  selector: 'app-back-campaign-panel',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './back-campaign-panel.html',
  styleUrl: './back-campaign-panel.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BackCampaignPanel {
  protected readonly auth = inject(AuthService);

  private readonly pledgesService = inject(PledgesService);
  private readonly destroyRef = inject(DestroyRef);

  readonly campaign = input.required<CampaignDetailsResponse>();
  readonly refreshRequested = output<void>();

  readonly submitting = signal(false);
  readonly redirecting = signal(false);
  readonly errorMessage = signal('');

  private readonly staleCampaign = signal<CampaignDetailsResponse | null>(null);

  readonly isLive = computed(
    () => this.campaign().status === 'Live'
  );

  readonly isOwnCampaign = computed(
    () =>
      this.auth.isLoggedIn() &&
      this.auth.session()?.id === this.campaign().ownerId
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

  readonly needsRefresh = computed(
    () => this.staleCampaign() === this.campaign()
  );

  readonly form = new FormGroup({
    amount: new FormControl<number | null>(null, [
      Validators.required,
      Validators.min(0.01),
      Validators.pattern(/^\d+(\.\d{1,2})?$/),
    ]),
    rewardTierId: new FormControl<number | null>(null),
  });

  onTierChange(): void {
    this.errorMessage.set('');

    const tierId = this.form.controls.rewardTierId.value;

    const tier = this.campaign().rewardTiers.find(
      item => item.id === tierId
    );

    const minimum = Math.max(0.01, tier?.minAmount ?? 0.01);

    const amountControl = this.form.controls.amount;

    amountControl.setValidators([
      Validators.required,
      Validators.min(minimum),
      Validators.pattern(/^\d+(\.\d{1,2})?$/),
    ]);

    amountControl.updateValueAndValidity();
  }

  submit(): void {
    this.auth.checkExpiry();

    if (
      !this.canBack() ||
      this.submitting() ||
      this.redirecting() ||
      this.needsRefresh()
    ) {
      return;
    }

    this.onTierChange();

    const { amount, rewardTierId } = this.form.getRawValue();

    if (this.form.invalid || amount === null) {
      this.form.markAllAsTouched();
      return;
    }

    if (rewardTierId !== null) {
      const tier = this.campaign().rewardTiers.find(
        item => item.id === rewardTierId
      );

      if (
        !tier ||
        (tier.placesLeft !== null && tier.placesLeft <= 0)
      ) {
        this.errorMessage.set(
          'This reward tier is no longer available.'
        );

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
        })
      )
      .subscribe({
        next: response => {
          if (!this.isValidApprovalUrl(response.approvalUrl)) {
            this.errorMessage.set(
              'Invalid PayPal approval URL.'
            );
            return;
          }

          this.redirecting.set(true);

          try {
            window.location.assign(response.approvalUrl);
          } catch {
            this.redirecting.set(false);
            this.errorMessage.set(
              'Unable to redirect to PayPal.'
            );
          }
        },

        error: (error: unknown) => {
          const parsed = parseProblemDetails(error);

          this.form.enable();

          this.errorMessage.set(parsed.detail);

          applyFieldErrors(
            this.form,
            parsed.fieldErrors
          );

          if (
            error instanceof HttpErrorResponse &&
            (
              error.status === 409 ||
              error.status === 404 ||
              error.status === 403 ||
              (
                error.status === 400 &&
                Object.keys(parsed.fieldErrors).length === 0
              )
            )
          ) {
            this.requestRefresh();
          }
        },
      });
  }

  private requestRefresh(): void {
    this.staleCampaign.set(this.campaign());
    this.refreshRequested.emit();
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