import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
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
import { Subject, catchError, of, switchMap } from 'rxjs';
import { parseProblemDetails } from '../../../../core/errors';
import { resolveApiAssetUrl } from '../../../../core/models/api-helpers';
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
  private readonly loadTrigger$ = new Subject<void>();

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

  constructor() {
    this.loadTrigger$
      .pipe(
        switchMap(() => {
          this.loading.set(true);
          this.error.set(null);
          return this.updatesService
            .getUpdates(this.campaignId(), this.page(), this.pageSize)
            .pipe(
              catchError((err: HttpErrorResponse) => {
                if (err.status === 401 || err.status === 403) {
                  this.error.set('Updates for this campaign are not publicly visible.');
                } else if (err.status === 404) {
                  this.error.set('Campaign updates were not found.');
                } else {
                  this.error.set(parseProblemDetails(err).detail || 'Failed to load updates.');
                }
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
    this.loadUpdates();
  }

  protected loadUpdates(): void {
    this.loadTrigger$.next();
  }

  protected onPageChange(newPage: number): void {
    this.page.set(newPage);
    this.loadUpdates();
  }

  protected onUpdatePosted(): void {
    this.page.set(1);
    this.loadUpdates();
  }

  protected updateImageUrl(u: CampaignUpdateResponse): string | null {
    return resolveApiAssetUrl(u.imageUrl);
  }
}
