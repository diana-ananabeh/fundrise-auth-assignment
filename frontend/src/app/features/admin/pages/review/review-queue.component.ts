import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { parseProblemDetails } from '../../../../core/errors';
import { CampaignListItemResponse } from '../../../../core/models/campaign.models';
import { ToastService } from '../../../../core/toast/toast.service';
import { CampaignReviewService } from '../../services/campaign-review.service';

@Component({
  selector: 'app-review-queue',
  standalone: true,
  imports: [RouterLink, DatePipe, DecimalPipe, FormsModule],
  templateUrl: './review-queue.component.html',
  styleUrl: './review-queue.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ReviewQueueComponent implements OnInit {
  private readonly reviewService = inject(CampaignReviewService);
  private readonly toast = inject(ToastService);

  protected readonly items = signal<CampaignListItemResponse[]>([]);
  protected readonly loading = signal<boolean>(true);
  protected readonly error = signal<string | null>(null);
  protected readonly busyId = signal<number | null>(null);

  protected readonly confirmApproveItem = signal<CampaignListItemResponse | null>(null);
  protected readonly rejectItem = signal<CampaignListItemResponse | null>(null);
  protected readonly rejectReason = signal<string>('');
  protected readonly rejectError = signal<string | null>(null);

  ngOnInit(): void {
    this.loadPending();
  }

  protected loadPending(): void {
    this.loading.set(true);
    this.error.set(null);

    this.reviewService.getPendingReview().subscribe({
      next: (res) => {
        this.items.set(res.items ?? []);
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(parseProblemDetails(err).detail || 'Failed to load pending campaigns.');
        this.loading.set(false);
      }
    });
  }

  protected openApproveConfirm(item: CampaignListItemResponse): void {
    if (this.busyId() !== null) return;
    this.confirmApproveItem.set(item);
  }

  protected closeApproveConfirm(): void {
    this.confirmApproveItem.set(null);
  }

  protected confirmApprove(): void {
    const item = this.confirmApproveItem();
    if (!item || this.busyId() !== null) return;

    this.busyId.set(item.id);
    this.reviewService.approve(item.id).subscribe({
      next: () => {
        this.items.update((list) => list.filter((c) => c.id !== item.id));
        this.busyId.set(null);
        this.confirmApproveItem.set(null);
        this.toast.showSuccess(`Campaign "${item.title}" approved and is now Live.`);
      },
      error: (err) => {
        this.busyId.set(null);
        this.confirmApproveItem.set(null);
        this.toast.showError(parseProblemDetails(err).detail);
      }
    });
  }

  protected openRejectDialog(item: CampaignListItemResponse): void {
    if (this.busyId() !== null) return;
    this.rejectItem.set(item);
    this.rejectReason.set('');
    this.rejectError.set(null);
  }

  protected closeRejectDialog(): void {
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

    this.reviewService.reject(item.id, reason).subscribe({
      next: () => {
        this.items.update((list) => list.filter((c) => c.id !== item.id));
        this.busyId.set(null);
        this.closeRejectDialog();
        this.toast.showSuccess(`Campaign "${item.title}" rejected.`);
      },
      error: (err) => {
        this.busyId.set(null);
        this.rejectError.set(parseProblemDetails(err).detail);
      }
    });
  }
}
