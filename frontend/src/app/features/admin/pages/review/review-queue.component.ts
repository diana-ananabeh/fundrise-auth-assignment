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
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Subject, catchError, of, switchMap } from 'rxjs';

import { LanguageService } from '../../../../core/i18n/language.service';
import { parseProblemDetails } from '../../../../core/errors';
import type { CampaignResponse } from '../../../../core/models/campaign.models';
import { ToastService } from '../../../../core/toast/toast.service';

import { CampaignReviewService } from '../../services/campaign-review.service';

@Component({
  selector: 'app-review-queue',
  standalone: true,
  imports: [RouterLink, DecimalPipe, FormsModule],
  templateUrl: './review-queue.component.html',
  styleUrl: './review-queue.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReviewQueueComponent implements OnInit {
  protected readonly i18n = inject(LanguageService);

  private readonly reviewService = inject(CampaignReviewService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly route = inject(ActivatedRoute);
  private readonly loadTrigger$ = new Subject<void>();

  protected readonly items = signal<CampaignResponse[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly busyId = signal<number | null>(null);

  protected readonly page = signal(1);
  protected readonly pageSize = 10;
  protected readonly totalPages = signal(1);
  protected readonly highlightedId = signal<number | null>(null);

  protected readonly confirmApproveItem =
    signal<CampaignResponse | null>(null);

  protected readonly rejectItem =
    signal<CampaignResponse | null>(null);

  protected readonly rejectReason = signal('');
  protected readonly rejectError = signal<string | null>(null);

  private readonly dateFormatter = computed(
    () =>
      new Intl.DateTimeFormat(
        this.i18n.lang() === 'ar' ? 'ar-JO' : 'en-US',
        {
          year: 'numeric',
          month: 'short',
          day: 'numeric',
        },
      ),
  );

  constructor() {
    this.loadTrigger$
      .pipe(
        switchMap(() => {
          this.loading.set(true);
          this.error.set(null);

          return this.reviewService
            .getPendingReview(this.page(), this.pageSize)
            .pipe(
              catchError((err) => {
                this.error.set(
                  parseProblemDetails(err).detail ||
                    this.i18n.t('reviewQueue.loadFallback'),
                );

                this.loading.set(false);
                return of(null);
              }),
            );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((result) => {
        if (result) {
          this.items.set(result.items ?? []);
          this.totalPages.set(
            Math.max(1, result.totalPages ?? 1),
          );
          this.loading.set(false);
        }
      });
  }

  ngOnInit(): void {
    const idParam = this.route.snapshot.paramMap.get('id');

    if (idParam && /^\d+$/.test(idParam)) {
      this.highlightedId.set(Number(idParam));
    }

    this.loadPending();
  }

  protected dateLabel(
    value: string | null | undefined,
  ): string {
    if (!value) {
      return '—';
    }

    const date = new Date(value);

    return Number.isNaN(date.getTime())
      ? '—'
      : this.dateFormatter().format(date);
  }

  protected categoryLabel(item: CampaignResponse): string {
    return item.categoryName
      ? this.i18n.categoryLabel(item.categoryName)
      : this.i18n.format('reviewQueue.categoryFallback', {
          id: item.categoryId,
        });
  }

  protected statusLabel(status: string): string {
    const key = `shared.status.${status}`;
    const translated = this.i18n.t(key);

    return translated === key ? status : translated;
  }

  protected loadPending(): void {
    this.loadTrigger$.next();
  }

  protected prevPage(): void {
    if (this.page() > 1) {
      this.page.update((page) => page - 1);
      this.loadPending();
    }
  }

  protected nextPage(): void {
    if (this.page() < this.totalPages()) {
      this.page.update((page) => page + 1);
      this.loadPending();
    }
  }

  protected openApproveConfirm(item: CampaignResponse): void {
    if (this.busyId() !== null) {
      return;
    }

    this.confirmApproveItem.set(item);
  }

  protected closeApproveConfirm(): void {
    if (this.busyId() !== null) {
      return;
    }

    this.confirmApproveItem.set(null);
  }

  protected confirmApprove(): void {
    const item = this.confirmApproveItem();

    if (!item || this.busyId() !== null) {
      return;
    }

    this.busyId.set(item.id);

    this.reviewService
      .approve(item.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.items.update((list) =>
            list.filter((campaign) => campaign.id !== item.id),
          );

          this.busyId.set(null);
          this.confirmApproveItem.set(null);

          this.toast.showSuccess(
            this.i18n.format('reviewQueue.approved', {
              name: item.title,
            }),
          );

          if (
            this.items().length === 0 &&
            this.page() > 1
          ) {
            this.page.update(
              (page) => Math.max(1, page - 1),
            );
          }

          this.loadPending();
        },
        error: (err) => {
          this.busyId.set(null);
          this.confirmApproveItem.set(null);

          this.toast.showError(
            parseProblemDetails(err).detail,
          );

          if (err?.status === 404 || err?.status === 409) {
            this.loadPending();
          }
        },
      });
  }

  protected openRejectDialog(item: CampaignResponse): void {
    if (this.busyId() !== null) {
      return;
    }

    this.rejectItem.set(item);
    this.rejectReason.set('');
    this.rejectError.set(null);
  }

  protected closeRejectDialog(): void {
    if (this.busyId() !== null) {
      return;
    }

    this.rejectItem.set(null);
    this.rejectReason.set('');
    this.rejectError.set(null);
  }

  protected submitReject(): void {
    const item = this.rejectItem();
    const reason = this.rejectReason().trim();

    if (!item || this.busyId() !== null) {
      return;
    }

    if (!reason) {
      this.rejectError.set(
        this.i18n.t('reviewQueue.reasonRequired'),
      );
      return;
    }

    this.busyId.set(item.id);
    this.rejectError.set(null);

    this.reviewService
      .reject(item.id, reason)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.items.update((list) =>
            list.filter((campaign) => campaign.id !== item.id),
          );

          this.busyId.set(null);
          this.closeRejectDialog();

          this.toast.showSuccess(
            this.i18n.format('reviewQueue.rejected', {
              name: item.title,
            }),
          );

          if (
            this.items().length === 0 &&
            this.page() > 1
          ) {
            this.page.update(
              (page) => Math.max(1, page - 1),
            );
          }

          this.loadPending();
        },
        error: (err) => {
          this.busyId.set(null);

          const parsed = parseProblemDetails(err);

          this.rejectError.set(
            parsed.fieldErrors['reason']?.[0] ??
              parsed.detail,
          );

          if (err?.status === 404 || err?.status === 409) {
            this.loadPending();
          }
        },
      });
  }
}