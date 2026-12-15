
import { CurrencyPipe, DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { catchError, of, switchMap } from 'rxjs';

import { AuthService } from '../../../../core/auth/auth.service';
import { parseProblemDetails } from '../../../../core/errors';
import { resolveApiAssetUrl } from '../../../../core/models/api-helpers';
import type {
  CampaignDetailsResponse,
  CampaignDetailsTierResponse,
  CampaignUpdateResponse,
} from '../../../../core/models/campaign.models';
import type { CampaignStatus } from '../../../../core/models/campaign-status';
import { ProgressBarComponent } from '../../../../shared/ui/progress-bar/progress-bar';
import { StateMessageComponent } from '../../../../shared/ui/state-message/state-message';
import { StatusBadgeComponent } from '../../../../shared/ui/status-badge/status-badge';
import { CampaignService } from '../../services/campaign.service';

type PageState = 'loading' | 'ready' | 'not-found' | 'unauthorized' | 'forbidden' | 'error';

/**
 * FE-16 · FR-12 — Campaign details page.
 *
 * Displays cover, title, owner, category, story, funding progress, reward tiers
 * (with places left / Full), updates, and a status banner for non-Live campaigns.
 * Owner/Admin can see private campaigns and decisionReason when applicable.
 *
 * Reserved template seams (HTML comments): back panel (FE-22), follow (FE-23),
 * post-update form (FE-25), comments (later).
 */
@Component({
  selector: 'app-campaign-details',
  standalone: true,
  imports: [
    CurrencyPipe,
    DatePipe,
    RouterLink,
    ProgressBarComponent,
    StateMessageComponent,
    StatusBadgeComponent,
  ],
  templateUrl: './campaign-details.html',
  styleUrl: './campaign-details.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CampaignDetailsPage {
  private readonly route = inject(ActivatedRoute);
  private readonly campaigns = inject(CampaignService);
  private readonly auth = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);

  readonly state = signal<PageState>('loading');
  readonly campaign = signal<CampaignDetailsResponse | null>(null);
  readonly decisionReason = signal<string | null>(null);
  readonly errorDetail = signal<string>('');

  /** Tracks whether the campaign cover image failed to load. */
  readonly coverImageFailed = signal(false);

  /** Absolute cover URL or null (fallback placeholder in template). */
  readonly coverUrl = computed(() =>
    resolveApiAssetUrl(this.campaign()?.coverImageUrl ?? null)
  );

  /** True when the signed-in user owns this campaign. */
  readonly isOwner = computed(() => {
    const c = this.campaign();
    const session = this.auth.session();
    if (!c || !session || !this.auth.isLoggedIn()) {
      return false;
    }
    return session.id === c.ownerId;
  });

  /** Admin role. */
  readonly isAdmin = computed(() => this.auth.role() === 'Admin');

  /** Owner or Admin may see extra private info (decision reason, etc.). */
  readonly isOwnerOrAdmin = computed(() => this.isOwner() || this.isAdmin());

  /** Status banner for any status other than Live. */
  readonly showStatusBanner = computed(() => {
    const status = this.campaign()?.status;
    return !!status && status !== 'Live';
  });

  readonly daysLeftLabel = computed(() => {
    const c = this.campaign();
    if (!c) {
      return '';
    }
    const days = c.daysLeft;
    const status = c.status;

    if (status === 'Draft' || status === 'PendingReview') {
      return 'Not started';
    }
    if (
      status === 'Successful' ||
      status === 'Failed' ||
      status === 'Rejected' ||
      status === 'Cancelled'
    ) {
      return 'Ended';
    }
    if (days == null) {
      return 'Ended';
    }
    if (days <= 0) {
      return 'Ending today';
    }
    if (days === 1) {
      return '1 day left';
    }
    return `${days} days left`;
  });

  readonly statusBannerMessage = computed(() => {
    const c = this.campaign();
    if (!c) {
      return '';
    }
    switch (c.status as CampaignStatus) {
      case 'Draft':
        return 'This campaign is a draft and is not visible to the public.';
      case 'PendingReview':
        return 'This campaign is awaiting admin review and is not live yet.';
      case 'Rejected':
        return 'This campaign was rejected and is not visible to the public.';
      case 'Cancelled':
        return 'This campaign was cancelled by an administrator.';
      case 'Successful':
        return 'This campaign has ended successfully — the funding goal was reached.';
      case 'Failed':
        return 'This campaign has ended without reaching its funding goal.';
      default:
        return '';
    }
  });

  constructor() {
    this.route.paramMap
      .pipe(
        switchMap((params) => {
          const raw = params.get('id');
          const id = raw ? Number(raw) : NaN;
          if (!Number.isInteger(id) || id <= 0) {
            this.state.set('not-found');
            this.campaign.set(null);
            this.decisionReason.set(null);
            this.coverImageFailed.set(false);
            return of(null);
          }

          this.state.set('loading');
          this.campaign.set(null);
          this.decisionReason.set(null);
          this.errorDetail.set('');
          this.coverImageFailed.set(false);

          return this.campaigns.getDetails(id).pipe(
            catchError((err: unknown) => {
              this.handleDetailsError(err);
              return of(null);
            })
          );
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((details) => {
        if (!details) {
          return;
        }
        this.campaign.set(details);
        this.state.set('ready');
        this.maybeLoadDecisionReason(details);
      });
  }

  retry(): void {
    const raw = this.route.snapshot.paramMap.get('id');
    const id = raw ? Number(raw) : NaN;
    if (!Number.isInteger(id) || id <= 0) {
      this.state.set('not-found');
      return;
    }

    this.state.set('loading');
    this.errorDetail.set('');
    this.coverImageFailed.set(false);

    this.campaigns
      .getDetails(id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (details) => {
          this.campaign.set(details);
          this.state.set('ready');
          this.maybeLoadDecisionReason(details);
        },
        error: (err: unknown) => this.handleDetailsError(err),
      });
  }

  /** Called when the campaign cover image cannot be loaded. */
  onCoverImageError(): void {
    this.coverImageFailed.set(true);
  }

  /** Places-left label for a reward tier. */
  placesLeftLabel(tier: CampaignDetailsTierResponse): string {
    if (tier.limit == null) {
      return 'Unlimited';
    }
    if (tier.placesLeft != null && tier.placesLeft <= 0) {
      return 'Full';
    }
    if (tier.placesLeft === 1) {
      return '1 place left';
    }
    return `${tier.placesLeft ?? 0} places left`;
  }

  isTierFull(tier: CampaignDetailsTierResponse): boolean {
    return tier.limit != null && (tier.placesLeft == null || tier.placesLeft <= 0);
  }

  updateImageUrl(update: CampaignUpdateResponse): string | null {
    return resolveApiAssetUrl(update.imageUrl);
  }

  private handleDetailsError(err: unknown): void {
    this.campaign.set(null);
    this.decisionReason.set(null);

    if (err instanceof HttpErrorResponse) {
      if (err.status === 404) {
        this.state.set('not-found');
        return;
      }
      if (err.status === 401) {
        this.state.set('unauthorized');
        this.errorDetail.set(
          'This campaign is not public. Please sign in if you are the owner or an administrator.'
        );
        return;
      }
      if (err.status === 403) {
        this.state.set('forbidden');
        this.errorDetail.set(
          'You do not have permission to view this campaign. Only the owner and administrators can open non-public campaigns.'
        );
        return;
      }
    }

    const parsed = parseProblemDetails(err);
    this.state.set('error');
    this.errorDetail.set(parsed.detail || 'We could not load this campaign.');
  }

  /**
   * For Rejected / Cancelled campaigns, fetch decisionReason from
   * GET /api/campaigns/{id} when the viewer is the owner or an Admin.
   * Details DTO intentionally omits the reason (INT-04 note).
   */
  private maybeLoadDecisionReason(details: CampaignDetailsResponse): void {
    const needsReason =
      details.status === 'Rejected' || details.status === 'Cancelled';
    if (!needsReason) {
      return;
    }

    const session = this.auth.session();
    if (!session || !this.auth.isLoggedIn()) {
      return;
    }

    const isOwner = session.id === details.ownerId;
    const isAdmin = this.auth.role() === 'Admin';
    if (!isOwner && !isAdmin) {
      return;
    }

    this.campaigns
      .getById(details.id)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        catchError(() => of(null))
      )
      .subscribe((entity) => {
        if (entity?.decisionReason) {
          this.decisionReason.set(entity.decisionReason);
        }
      });
  }
}
