import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { parseProblemDetails } from '../../../../core/errors';
import { ToastService } from '../../../../core/toast/toast.service';
import { FollowService, FollowedCampaignDto } from '../../services/follow.service';

@Component({
  selector: 'app-followed-campaigns',
  standalone: true,
  imports: [RouterLink, DecimalPipe],
  templateUrl: './followed-campaigns.component.html',
  styleUrl: './followed-campaigns.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class FollowedCampaignsComponent implements OnInit {
  private readonly followService = inject(FollowService);
  private readonly toast = inject(ToastService);

  protected readonly items = signal<FollowedCampaignDto[]>([]);
  protected readonly loading = signal<boolean>(true);
  protected readonly error = signal<string | null>(null);
  protected readonly page = signal<number>(1);
  protected readonly pageSize = 10;
  protected readonly totalPages = signal<number>(1);
  protected readonly unfollowingId = signal<number | null>(null);

  ngOnInit(): void {
    this.loadFollowed();
  }

  protected loadFollowed(): void {
    this.loading.set(true);
    this.error.set(null);

    this.followService.getFollowed(this.page(), this.pageSize).subscribe({
      next: (res) => {
        this.items.set(res.items ?? []);
        this.totalPages.set(Math.max(1, res.totalPages ?? 1));
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(parseProblemDetails(err).detail || 'Failed to load followed campaigns.');
        this.loading.set(false);
      }
    });
  }

  protected unfollow(campaignId: number): void {
    if (this.unfollowingId() !== null) return;
    this.unfollowingId.set(campaignId);

    this.followService.unfollow(campaignId).subscribe({
      next: () => {
        this.items.update((list) => list.filter((c) => c.campaignId !== campaignId));
        this.unfollowingId.set(null);
        this.toast.showSuccess('Unfollowed campaign.');
      },
      error: (err) => {
        this.unfollowingId.set(null);
        this.toast.showError(parseProblemDetails(err).detail);
      }
    });
  }

  protected prevPage(): void {
    if (this.page() > 1) {
      this.page.update((p) => p - 1);
      this.loadFollowed();
    }
  }

  protected nextPage(): void {
    if (this.page() < this.totalPages()) {
      this.page.update((p) => p + 1);
      this.loadFollowed();
    }
  }
}
