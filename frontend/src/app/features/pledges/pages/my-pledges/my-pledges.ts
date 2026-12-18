import { CurrencyPipe, DatePipe } from '@angular/common';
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
import { RouterLink } from '@angular/router';
import { catchError, finalize, from, tap, ignoreElements } from 'rxjs';

import { LanguageService } from '../../../../core/i18n/language.service';
import type { MyPledgeResponse } from '../../../../core/models/pledge.models';
import { parseProblemDetails, parseBlobProblemDetails } from '../../../../core/errors';
import { ToastService } from '../../../../core/toast/toast.service';
import { StateMessageComponent } from '../../../../shared/ui/state-message/state-message';
import { PledgesService } from '../../services/pledges.service';

@Component({
  selector: 'app-my-pledges',
  imports: [RouterLink, CurrencyPipe, DatePipe, StateMessageComponent],
  templateUrl: './my-pledges.html',
  styleUrl: './my-pledges.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MyPledges implements OnInit {
  private readonly pledgesService = inject(PledgesService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly i18n = inject(LanguageService);

  readonly pledges = signal<MyPledgeResponse[]>([]);

  readonly totalPledgedAmount = computed(() =>
    this.pledges()
      .filter((p) => p.status === 'Paid')
      .reduce((sum, p) => sum + (p.amount ?? 0), 0),
  );

  readonly supportedCampaignsCount = computed(
    () =>
      new Set(
        this.pledges()
          .filter((p) => p.status === 'Paid')
          .map((p) => p.campaignId),
      ).size,
  );

  readonly successfulPledgesCount = computed(
    () => this.pledges().filter((p) => p.status === 'Paid').length,
  );
  readonly loading = signal(false);
  readonly error = signal('');
  readonly downloadingId = signal<number | null>(null);
  readonly downloadError = signal('');

  ngOnInit(): void {
    this.loadPledges();
  }

  loadPledges(): void {
    if (this.loading()) return;

    this.loading.set(true);
    this.error.set('');
    this.downloadError.set('');

    this.pledgesService
      .getMyPledges()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false)),
      )
      .subscribe({
        next: (pledges) => {
          this.pledges.set(pledges);
        },
        error: (error: unknown) => {
          this.error.set(parseProblemDetails(error).detail);
        },
      });
  }

  badgeClass(status: MyPledgeResponse['status']): string {
    switch (status) {
      case 'Pending':
        return 'bg-warning text-dark';
      case 'Paid':
        return 'bg-success';
      case 'Failed':
        return 'bg-danger';
      case 'Refunded':
        return 'bg-info text-dark';
      default:
        return 'bg-secondary';
    }
  }

  downloadReceipt(pledge: MyPledgeResponse): void {
    if (!pledge.canDownloadReceipt || this.downloadingId() !== null) {
      return;
    }

    this.downloadingId.set(pledge.pledgeId);
    this.downloadError.set('');

    this.pledgesService
      .downloadReceipt(pledge.pledgeId)
      .pipe(
        catchError((error: unknown) => {
          return from(parseBlobProblemDetails(error)).pipe(
            tap((parsed) => {
              this.downloadError.set(parsed.detail);
            }),
            ignoreElements(),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          this.downloadingId.set(null);
        }),
      )
      .subscribe({
        next: (response) => {
          const blob = response.body;

          if (!blob || blob.size === 0) {
            this.downloadError.set('The receipt file is empty.');
            return;
          }

          if (blob.type.split(';')[0] !== 'application/pdf') {
            this.downloadError.set('Invalid receipt file format.');
            return;
          }

          const fileName = this.getFileName(
            response.headers.get('Content-Disposition'),
            pledge.pledgeId,
          );

          try {
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');

            try {
              link.href = url;
              link.download = fileName;

              document.body.appendChild(link);
              link.click();

              this.toast.showSuccess('Receipt ready.');
            } finally {
              link.remove();
              setTimeout(() => URL.revokeObjectURL(url), 1000);
            }
          } catch {
            this.downloadError.set('Unable to start the receipt download.');
          }
        },
      });
  }

  private getFileName(disposition: string | null, pledgeId: number): string {
    const fallback = `receipt-${pledgeId}.pdf`;

    if (!disposition) return fallback;

    let fileName = '';

    const encoded = disposition.match(/(?:^|;)\s*filename\*\s*=\s*UTF-8'[^']*'([^;]+)/i);

    if (encoded) {
      try {
        fileName = decodeURIComponent(encoded[1].trim());
      } catch {
        return fallback;
      }
    } else {
      const regular = disposition.match(/(?:^|;)\s*filename\s*=\s*(?:"([^"]+)"|([^;]+))/i);

      fileName = regular?.[1] ?? regular?.[2] ?? '';
    }

    fileName = Array.from(fileName)
      .map((char) => {
        const code = char.charCodeAt(0);

        return code < 32 || code === 127 ? '_' : char;
      })
      .join('')
      .replace(/[<>:"/\\|?*]/g, '_')
      .trim()
      .replace(/^\.+/, '')
      .trim();

    if (!fileName || !fileName.toLowerCase().endsWith('.pdf')) {
      return fallback;
    }

    const baseName = fileName.slice(0, -4).trim();

    if (!baseName) return fallback;

    return `${Array.from(baseName).slice(0, 120).join('')}.pdf`;
  }
}
