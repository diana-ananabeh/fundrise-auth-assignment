import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  inject,
  input,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { parseProblemDetails } from '../../../../core/errors';
import { CampaignUpdateResponse } from '../../../../core/models/campaign.models';
import { PaginationComponent } from '../../../../shared/ui/pagination/pagination';
import { CampaignUpdatesService } from '../../services/campaign-updates.service';
import { PostUpdateFormComponent } from '../post-update-form/post-update-form.component';

@Component({
  selector: 'app-campaign-updates',
  imports: [DatePipe, PaginationComponent, PostUpdateFormComponent],
  templateUrl: './campaign-updates.component.html',
  styleUrl: './campaign-updates.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CampaignUpdatesComponent implements OnInit {
  private readonly updatesService = inject(CampaignUpdatesService);
  private readonly destroyRef = inject(DestroyRef);

  readonly campaignId = input.required<number>();
  readonly ownerId = input.required<number>();
  readonly currentUserId = input<number | null>(null);
  readonly status = input.required<string>();

  protected readonly items = signal<CampaignUpdateResponse[]>([]);
  protected readonly loading = signal<boolean>(true);
  protected readonly error = signal<string | null>(null);
  protected readonly page = signal<number>(1);
  protected readonly pageSize = 10;
  protected readonly totalPages = signal<number>(1);
  protected readonly totalCount = signal<number>(0);

  ngOnInit(): void {
    this.loadUpdates();
  }

  protected loadUpdates(): void {
    this.loading.set(true);
    this.error.set(null);

    this.updatesService
      .getUpdates(this.campaignId(), this.page(), this.pageSize)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.items.set(res.items ?? []);
          this.totalCount.set(res.totalCount ?? 0);
          this.totalPages.set(Math.max(1, res.totalPages ?? 1));
          this.loading.set(false);
        },
        error: (err) => {
          if (err?.status === 401 || err?.status === 403) {
            this.error.set('Updates for this campaign are not publicly visible.');
          } else if (err?.status === 404) {
            this.error.set('Campaign updates were not found.');
          } else {
            this.error.set(parseProblemDetails(err).detail || 'Failed to load updates.');
          }
          this.loading.set(false);
        },
      });
  }

  protected onPageChange(newPage: number): void {
    this.page.set(newPage);
    this.loadUpdates();
  }

  protected onUpdatePosted(): void {
    this.page.set(1);
    this.loadUpdates();
  }
}
