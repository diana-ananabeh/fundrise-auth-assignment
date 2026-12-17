import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { CurrencyPipe } from '@angular/common';
import { timeout } from 'rxjs';

import { PledgesService } from '../../services/pledges.service';
import type { CapturePaymentResponse } from '../../../../core/models/pledge.models';

type PaymentState = 'loading' | 'success' | 'failed' | 'unknown' | 'invalid';

@Component({
  selector: 'app-paypal-return',
  imports: [RouterLink, CurrencyPipe],
  templateUrl: './paypal-return.html',
  styleUrl: './paypal-return.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PaypalReturn {
  private readonly route = inject(ActivatedRoute);
  private readonly service = inject(PledgesService);
  private readonly destroyRef = inject(DestroyRef);

  readonly state = signal<PaymentState>('loading');
  readonly message = signal('');
  readonly payment = signal<CapturePaymentResponse | null>(null);

  constructor() {
    const tokens = this.route.snapshot.queryParamMap.getAll('token');
    const orderId = tokens[0];

    if (tokens.length !== 1 || !orderId || !/^[A-Za-z0-9]{1,64}$/.test(orderId)) {
      this.state.set('invalid');
      this.message.set('The PayPal order ID is missing or invalid.');
      return;
    }

    this.service.capturePayment(orderId)
      .pipe(
        timeout(60000),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (response) => {
          if (response.gatewayReference !== orderId) {
            this.showUnknown();
            return;
          }

          this.payment.set(response);

          switch (response.status) {
            case 'Paid':
              this.state.set('success');
              this.message.set('Your payment has been confirmed.');
              break;

            case 'Failed':
              this.state.set('failed');
              this.message.set('Your pledge was not completed. The campaign may no longer accept payments.');
              break;

            case 'Refunded':
              this.state.set('failed');
              this.message.set('This pledge has already been refunded.');
              break;

            default:
              this.showUnknown();
          }
        },
        error: (error: unknown) => {
          if (error instanceof HttpErrorResponse) {
            switch (error.status) {
              case 401:
                // The auth interceptor handles login redirection.
                return;

              case 400:
                this.state.set('failed');
                this.message.set('The payment request could not be completed. Check My Pledges for its current status.');
                return;

              case 403:
              case 404:
                this.state.set('invalid');
                this.message.set('This payment order is unavailable or does not belong to your account.');
                return;
            }
          }

          this.showUnknown();
        },
      });
  }

  private showUnknown(): void {
    this.state.set('unknown');
    this.message.set('We could not confirm your payment status. Check My Pledges before attempting another payment.');
  }
}
