import { CurrencyPipe } from '@angular/common';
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
import {
  EMPTY,
  Observable,
  Subject,
  catchError,
  map,
  merge,
  of,
  switchMap,
  tap,
} from 'rxjs';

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
import { CampaignUpdatesComponent } from '../../../social/components/campaign-updates/campaign-updates.component';
import { BackCampaignPanel } from '../../../pledges/components/back-campaign-panel/back-campaign-panel';
import { CampaignService } from '../../services/campaign.service';

type PageState =
  | 'loading'
  | 'ready'
  | 'not-found'
  | 'unauthorized'
  | 'forbidden'
  | 'error';

/**
 * FE-16 / FR-12 — Campaign Details Page
 *
 * Displays the full campaign story, funding progress, reward tiers,
 * and campaign updates.
 *
 * Access rules:
 * - Public visitors can view public campaign statuses.
 * - Owners and Admins can view non-public campaign details.
 *
 * Integrations:
 * - FE-25 / FR-16: Back / pledge panel.
 * - FE-22: Follow campaign integration.
 * - FE-23: Post-update form.
 */
@Component({
  selector: 'app-campaign-details',
  standalone: true,
  imports: [
    CurrencyPipe,
    RouterLink,
    ProgressBarComponent,
    StateMessageComponent,
    StatusBadgeComponent,
    CampaignUpdatesComponent,
    BackCampaignPanel,
  ],
  templateUrl: './campaign-details.html',
  styleUrl: './campaign-details.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CampaignDetailsPage {
  private readonly route = inject(ActivatedRoute);
  private readonly campaigns = inject(CampaignService);
  private readonly auth = inject(AuthService);
  readonly currentUserId = computed(() => this.auth.session()?.id ?? null);
  private readonly destroyRef = inject(DestroyRef);

  // Retry requests are merged with route changes so switchMap
  // can cancel any previous in-flight request.
  private readonly retryRequests = new Subject<void>();

  readonly state = signal<PageState>('loading');
  readonly campaign = signal<CampaignDetailsResponse | null>(null);
  readonly decisionReason = signal<string | null>(null);
  readonly errorDetail = signal<string>('');
  readonly coverImageFailed = signal(false);

  // Resolve relative API image paths into browser-safe URLs.
  readonly coverUrl = computed(() =>
    resolveApiAssetUrl(this.campaign()?.coverImageUrl ?? null)
  );

  // Ownership is checked against the authenticated session.
  readonly isOwner = computed(() => {
    const c = this.campaign();
    const session = this.auth.session();

    if (!c || !session || !this.auth.isLoggedIn()) {
      return false;
    }

    return session.id === c.ownerId;
  });

  readonly isAdmin = computed(() => this.auth.role() === 'Admin');

  readonly isOwnerOrAdmin = computed(
    () => this.isOwner() || this.isAdmin()
  );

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
    // Listen to both route changes and retry requests.
    // switchMap ensures that stale requests cannot update the page.
    merge(
      this.route.paramMap.pipe(
        map((params) => params.get('id'))
      ),
      this.retryRequests.pipe(
        map(() => this.route.snapshot.paramMap.get('id'))
      )
    )
      .pipe(
        switchMap((raw) => {
          const id = raw ? Number(raw) : NaN;

          // Preserve the current panel when refreshing the same campaign.
          const preserveCampaign =
            this.state() === 'ready' &&
            this.campaign()?.id === id;

          if (!preserveCampaign) {
            this.campaign.set(null);
            this.decisionReason.set(null);
            this.coverImageFailed.set(false);
          }

          this.errorDetail.set('');

          if (!Number.isInteger(id) || id <= 0) {
            this.state.set('not-found');
            return EMPTY;
          }

          if (!preserveCampaign) {
            this.state.set('loading');
          }

          return this.campaigns.getDetails(id).pipe(
            switchMap((details) => {
              this.campaign.set(details);
              this.state.set('ready');

              // Load the private decision reason only when permitted.
              return this.loadDecisionReason(details).pipe(
                tap((reason) => {
                  this.decisionReason.set(reason);
                })
              );
            }),
            catchError((err: unknown) => {
              this.handleDetailsError(err);
              return EMPTY;
            })
          );
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe();
  }

  retry(): void {
    this.retryRequests.next();
  }

  onCoverImageError(): void {
    this.coverImageFailed.set(true);
  }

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
    return (
      tier.limit != null &&
      (tier.placesLeft == null || tier.placesLeft <= 0)
    );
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
    this.errorDetail.set(
      parsed.detail || 'We could not load this campaign.'
    );
  }

  /**
   * Loads the decision reason only for the campaign owner or an Admin.
   * The request is part of the route loading flow, so switchMap cancels it
   * when the route changes or retry is triggered.
   */
  private loadDecisionReason(
    details: CampaignDetailsResponse
  ): Observable<string | null> {
    const needsReason =
      details.status === 'Rejected' ||
      details.status === 'Cancelled';

    if (!needsReason) {
      return of(null);
    }

    const session = this.auth.session();

    if (!session || !this.auth.isLoggedIn()) {
      return of(null);
    }

    const isOwner = session.id === details.ownerId;
    const isAdmin = this.auth.role() === 'Admin';

    if (!isOwner && !isAdmin) {
      return of(null);
    }

    return this.campaigns.getById(details.id).pipe(
      map((entity) => entity?.decisionReason ?? null),
      catchError(() => of(null))
    );
  }
}
