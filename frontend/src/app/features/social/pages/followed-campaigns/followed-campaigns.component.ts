import { DecimalPipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { Subject, catchError, of, switchMap } from 'rxjs';
import { parseProblemDetails } from '../../../../core/errors';
import { resolveApiAssetUrl } from '../../../../core/models/api-helpers';
import { LanguageService } from '../../../../core/i18n/language.service';
import { ToastService } from '../../../../core/toast/toast.service';
import { PaginationComponent } from '../../../../shared/ui/pagination/pagination';
import { ProgressBarComponent } from '../../../../shared/ui/progress-bar/progress-bar';
import { StateMessageComponent } from '../../../../shared/ui/state-message/state-message';
import { StatusBadgeComponent } from '../../../../shared/ui/status-badge/status-badge';
import { FollowService, FollowedCampaignDto } from '../../services/follow.service';

@Component({
  selector: 'app-followed-campaigns',
  imports: [
    RouterLink,
    DecimalPipe,
    PaginationComponent,
    ProgressBarComponent,
    StateMessageComponent,
    StatusBadgeComponent,
  ],
  templateUrl: './followed-campaigns.component.html',
  styleUrl: './followed-campaigns.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FollowedCampaignsComponent implements OnInit {
  private readonly followService = inject(FollowService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly i18n = inject(LanguageService);
  private readonly loadTrigger$ = new Subject<boolean>();

  protected readonly items = signal<FollowedCampaignDto[]>([]);
  protected readonly loading = signal<boolean>(true);
  protected readonly error = signal<string | null>(null);
  protected readonly page = signal<number>(1);
  protected readonly pageSize = 10;
  protected readonly totalPages = signal<number>(1);
  protected readonly unfollowingId = signal<number | null>(null);

  constructor() {
    this.loadTrigger$
      .pipe(
        switchMap((quiet) => {
          if (!quiet) {
            this.loading.set(true);
          }
          this.error.set(null);
          return this.followService.getFollowed(this.page(), this.pageSize).pipe(
            catchError((err) => {
              this.error.set(
                parseProblemDetails(err).detail || 'Failed to load followed campaigns.'
              );
              this.loading.set(false);
              return of(null);
            })
          );
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((res) => {
        if (!res) return;
        const list = res.items ?? [];
        if (list.length === 0 && this.page() > 1) {
          this.page.update((p) => Math.max(1, p - 1));
          this.loadFollowed();
          return;
        }
        this.items.set(list);
        this.totalPages.set(Math.max(1, res.totalPages ?? 1));
        this.loading.set(false);
      });
  }

  ngOnInit(): void {
    this.loadFollowed();
  }

  protected loadFollowed(quiet = false): void {
    this.loadTrigger$.next(quiet);
  }

  protected coverUrl(c: FollowedCampaignDto): string | null {
    return resolveApiAssetUrl(c.coverImageUrl);
  }

  protected unfollow(campaignId: number): void {
    if (this.unfollowingId() !== null) return;
    this.unfollowingId.set(campaignId);

    this.followService
      .unfollow(campaignId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.unfollowingId.set(null);
          this.toast.showSuccess('Unfollowed campaign.');
          this.loadFollowed(true);
        },
        error: (err) => {
          this.unfollowingId.set(null);
          if (err?.status === 404) {
            this.toast.showInfo('Campaign was already unfollowed.');
            this.loadFollowed(true);
            return;
          }
          if (err?.status !== 401) {
            this.toast.showError(parseProblemDetails(err).detail);
          }
        },
      });
  }

  protected onPageChange(newPage: number): void {
    this.page.set(newPage);
    this.loadFollowed();
  }
}
