import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DatePipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Subject, catchError, of, switchMap } from 'rxjs';
import { parseProblemDetails } from '../../../../core/errors';
import { CampaignResponse } from '../../../../core/models/campaign.models';
import { ToastService } from '../../../../core/toast/toast.service';
import { CampaignReviewService } from '../../services/campaign-review.service';

@Component({
  selector: 'app-review-queue',
  standalone: true,
  imports: [RouterLink, DatePipe, DecimalPipe, FormsModule],
  templateUrl: './review-queue.component.html',
  styleUrl: './review-queue.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ReviewQueueComponent implements OnInit {
  private readonly reviewService = inject(CampaignReviewService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly route = inject(ActivatedRoute);
  private readonly loadTrigger$ = new Subject<void>();

  protected readonly items = signal<CampaignResponse[]>([]);
  protected readonly loading = signal<boolean>(true);
  protected readonly error = signal<string | null>(null);
  protected readonly busyId = signal<number | null>(null);
  protected readonly page = signal<number>(1);
  protected readonly pageSize = 10;
  protected readonly totalPages = signal<number>(1);
  protected readonly highlightedId = signal<number | null>(null);

  protected readonly confirmApproveItem = signal<CampaignResponse | null>(null);
  protected readonly rejectItem = signal<CampaignResponse | null>(null);
  protected readonly rejectReason = signal<string>('');
  protected readonly rejectError = signal<string | null>(null);

  constructor() {
    this.loadTrigger$
      .pipe(
        switchMap(() => {
          this.loading.set(true);
          this.error.set(null);
          return this.reviewService.getPendingReview(this.page(), this.pageSize).pipe(
            catchError((err) => {
              this.error.set(parseProblemDetails(err).detail || 'Failed to load pending campaigns.');
              this.loading.set(false);
              return of(null);
            })
          );
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((res) => {
        if (res) {
          this.items.set(res.items ?? []);
          this.totalPages.set(Math.max(1, res.totalPages ?? 1));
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

  protected loadPending(): void {
    this.loadTrigger$.next();
  }

  protected prevPage(): void {
    if (this.page() > 1) {
      this.page.update((p) => p - 1);
      this.loadPending();
    }
  }

  protected nextPage(): void {
    if (this.page() < this.totalPages()) {
      this.page.update((p) => p + 1);
      this.loadPending();
    }
  }

  protected openApproveConfirm(item: CampaignResponse): void {
    if (this.busyId() !== null) return;
    this.confirmApproveItem.set(item);
  }

  protected closeApproveConfirm(): void {
    if (this.busyId() !== null) return;
    this.confirmApproveItem.set(null);
  }

  protected confirmApprove(): void {
    const item = this.confirmApproveItem();
    if (!item || this.busyId() !== null) return;

    this.busyId.set(item.id);
    this.reviewService
      .approve(item.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.items.update((list) => list.filter((c) => c.id !== item.id));
          this.busyId.set(null);
          this.confirmApproveItem.set(null);
          this.toast.showSuccess(`Campaign "${item.title}" approved and is now Live.`);
          if (this.items().length === 0 && this.page() > 1) {
            this.page.update((p) => Math.max(1, p - 1));
          }
          this.loadPending();
        },
        error: (err) => {
          this.busyId.set(null);
          this.confirmApproveItem.set(null);
          this.toast.showError(parseProblemDetails(err).detail);
          if (err?.status === 404 || err?.status === 409) {
            this.loadPending();
          }
        }
      });
  }

  protected openRejectDialog(item: CampaignResponse): void {
    if (this.busyId() !== null) return;
    this.rejectItem.set(item);
    this.rejectReason.set('');
    this.rejectError.set(null);
  }

  protected closeRejectDialog(): void {
    if (this.busyId() !== null) return;
    this.rejectItem.set(null);
    this.rejectReason.set('');
    this.rejectError.set(null);
  }

  protected submitReject(): void {
    const item = this.rejectItem();
    const reason = this.rejectReason().trim();
    if (!item || this.busyId() !== null) return;

    if (!reason) {
      this.rejectError.set('Rejection reason is required.');
      return;
    }

    this.busyId.set(item.id);
    this.rejectError.set(null);

    this.reviewService
      .reject(item.id, reason)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.items.update((list) => list.filter((c) => c.id !== item.id));
          this.busyId.set(null);
          this.closeRejectDialog();
          this.toast.showSuccess(`Campaign "${item.title}" rejected.`);
          if (this.items().length === 0 && this.page() > 1) {
            this.page.update((p) => Math.max(1, p - 1));
          }
          this.loadPending();
        },
        error: (err) => {
          this.busyId.set(null);
          const parsed = parseProblemDetails(err);
          this.rejectError.set(parsed.fieldErrors['reason']?.[0] ?? parsed.detail);
          if (err?.status === 404 || err?.status === 409) {
            this.loadPending();
          }
        }
      });
  }
}
