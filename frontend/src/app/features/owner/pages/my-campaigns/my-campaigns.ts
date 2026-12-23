import { CurrencyPipe, DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { Subscription, catchError, from, map, mergeMap, of } from 'rxjs';

import { parseProblemDetails } from '../../../../core/errors';
import type { CampaignResponse } from '../../../../core/models/campaign.models';
import type { CampaignStatus } from '../../../../core/models/campaign-status';
import { ToastService } from '../../../../core/toast/toast.service';
import { ConfirmDialogComponent } from '../../../../shared/ui/confirm-dialog/confirm-dialog';
import { PaginationComponent } from '../../../../shared/ui/pagination/pagination';
import { ProgressBarComponent } from '../../../../shared/ui/progress-bar/progress-bar';
import { StateMessageComponent } from '../../../../shared/ui/state-message/state-message';
import { StatusBadgeComponent } from '../../../../shared/ui/status-badge/status-badge';
import { CampaignService } from '../../../campaigns/services/campaign.service';
import { OwnerCampaignService } from '../../services/owner-campaign.service';

/** Page size sent to GET /api/campaigns/mine (the API allows 1-50). */
export const MY_CAMPAIGNS_PAGE_SIZE = 10;

/** How many reward-tier checks run in parallel after the list loads. */
const TIER_CHECK_CONCURRENCY = 4;

/** 4xx answers that mean our copy of a campaign may be out of date. */
const RESYNC_STATUS_CODES: readonly number[] = [400, 403, 404, 409];

/** Which review action a status offers (backend: EnsureCanSubmit / EnsureCanResubmit). */
export type ReviewAction = 'submit' | 'resubmit';

/**
 * How a status presents money. The API's raisedAmount and backersCount are not
 * reduced by refunds, so for a 'closed' campaign they are history, not funds held.
 */
export type FundingStage = 'open' | 'closed' | 'unpublished';

const FUNDING_STAGES: Readonly<Record<CampaignStatus, FundingStage>> = {
  Draft: 'unpublished',
  PendingReview: 'unpublished',
  Rejected: 'unpublished',
  Live: 'open',
  Successful: 'open',
  Failed: 'closed',
  Cancelled: 'closed',
};

/** State of the campaigns table. */
export type TableState = 'loading' | 'ready' | 'empty' | 'error';

/** Known reward-tier state of a Draft or Rejected campaign. */
export type TierInfo = 'loading' | 'error' | number;

export interface PendingConfirmation {
  readonly id: number;
  readonly action: ReviewAction;
}

export interface ActionFeedback {
  readonly kind: 'warning' | 'danger';
  readonly title: string;
  readonly message: string;
  /** Field-level validation messages from the API, when there are any. */
  readonly details: readonly string[];
}

function reviewActionFor(status: CampaignStatus): ReviewAction | null {
  switch (status) {
    case 'Draft':
      return 'submit';
    case 'Rejected':
      return 'resubmit';
    default:
      return null;
  }
}

/**
 * FE-19 / FR-10 "My campaigns" for the Campaign Owner.
 *
 * Lists the owner's campaigns with status badges and decision reasons and
 * offers exactly the actions each status allows. Submit / resubmit always ask
 * for confirmation, need a reward tier, lock while the request runs and move
 * the row to PendingReview as soon as the API accepts them. Business rules
 * (ownership, allowed transitions, the reward tier requirement) stay on the
 * backend: its messages are shown as they are.
 */
@Component({
  selector: 'app-my-campaigns',
  standalone: true,
  imports: [
    CurrencyPipe,
    DatePipe,
    RouterLink,
    ConfirmDialogComponent,
    PaginationComponent,
    ProgressBarComponent,
    StateMessageComponent,
    StatusBadgeComponent,
  ],
  templateUrl: './my-campaigns.html',
  styleUrl: './my-campaigns.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MyCampaignsPage implements OnInit {
  private readonly ownerCampaigns = inject(OwnerCampaignService);
  private readonly campaigns = inject(CampaignService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  /** The owner's campaigns on the current page. */
  readonly items = signal<readonly CampaignResponse[]>([]);
  /** Campaign whose submit / resubmit request is running, if any. */
  readonly busyId = signal<number | null>(null);
  /** Loading / ready / empty / error state of the table. */
  readonly table = signal<TableState>('loading');
  /** Message of the last failed list load. */
  readonly error = signal<string | null>(null);

  readonly page = signal(1);
  readonly totalPages = signal(1);
  readonly refreshing = signal(false);

  /** Reward tiers known per Draft / Rejected campaign (from the details API). */
  readonly tiers = signal<Readonly<Record<number, TierInfo>>>({});

  /** Submit / resubmit waiting for the owner's confirmation. */
  readonly confirm = signal<PendingConfirmation | null>(null);

  /** Result of the last failed action (409, validation, missing tiers ...). */
  readonly feedback = signal<ActionFeedback | null>(null);

  readonly confirmCampaign = computed(() => {
    const pending = this.confirm();

    return pending
      ? (this.items().find((c) => c.id === pending.id) ?? null)
      : null;
  });

  readonly confirmTitle = computed(() =>
    this.confirm()?.action === 'resubmit'
      ? 'Resubmit campaign for review'
      : 'Submit campaign for review'
  );

  readonly confirmMessage = computed(() => {
    const pending = this.confirm();
    const campaign = this.confirmCampaign();

    if (!pending || !campaign) {
      return '';
    }

    const verb = pending.action === 'resubmit' ? 'Resubmit' : 'Submit';

    return `${verb} "${campaign.title}" for admin review? It cannot be edited while it is pending review.`;
  });

  readonly confirmText = computed(() =>
    this.confirm()?.action === 'resubmit' ? 'Resubmit' : 'Submit'
  );

  private loadSub: Subscription | null = null;
  private loadGeneration = 0;
  private tierSubs = new Subscription();
  private tierGeneration = 0;

  constructor() {
    this.destroyRef.onDestroy(() => {
      this.loadSub?.unsubscribe();
      this.tierSubs.unsubscribe();
    });
  }

  ngOnInit(): void {
    this.load('initial');
  }

  /** Reload the current page. 'refresh' keeps the table on screen meanwhile. */
  load(mode: 'initial' | 'refresh'): void {
    this.loadSub?.unsubscribe();
    this.loadGeneration += 1;

    const generation = this.loadGeneration;

    if (mode === 'initial') {
      this.table.set('loading');
      this.error.set(null);
    } else {
      this.refreshing.set(true);
    }

    this.loadSub = this.ownerCampaigns
      .getMine(this.page(), MY_CAMPAIGNS_PAGE_SIZE)
      .subscribe({
        next: (result) => {
          if (generation !== this.loadGeneration) {
            return;
          }

          this.refreshing.set(false);

          const totalPages = Math.max(1, result.totalPages ?? 1);

          // The page vanished (campaigns removed): step back and reload.
          if ((result.items ?? []).length === 0 && this.page() > 1) {
            this.page.set(Math.min(this.page() - 1, totalPages));
            this.load(mode);
            return;
          }

          this.totalPages.set(totalPages);
          this.applyItems(result.items ?? []);
        },
        error: (err: unknown) => {
          if (generation !== this.loadGeneration) {
            return;
          }

          this.refreshing.set(false);

          const message = this.describe(err).message;

          if (mode === 'initial' || this.items().length === 0) {
            this.error.set(message);
            this.table.set('error');
          } else {
            // Keep the last list for reading and tell the owner.
            this.feedback.set({
              kind: 'danger',
              title: 'Could not refresh your campaigns',
              message,
              details: [],
            });
          }
        },
      });
  }

  goToPage(page: number): void {
    if (this.busyId() !== null || page === this.page()) {
      return;
    }

    this.page.set(page);
    this.load('initial');
  }

  /** Ask for confirmation before submitting a Draft or resubmitting a Rejected campaign. */
  askConfirmation(campaign: CampaignResponse): void {
    const action = reviewActionFor(campaign.status);

    if (action === null || !this.canSubmit(campaign)) {
      return;
    }

    this.feedback.set(null);
    this.confirm.set({ id: campaign.id, action });
  }

  cancelConfirmation(): void {
    // The request is already on its way: the dialog closes when it finishes.
    if (this.busyId() !== null) {
      return;
    }

    this.confirm.set(null);
  }

  confirmAction(): void {
    const pending = this.confirm();

    // One request at a time: a second click while one runs does nothing.
    if (!pending || this.busyId() !== null) {
      return;
    }

    const campaign = this.items().find((c) => c.id === pending.id);

    if (!campaign) {
      this.confirm.set(null);
      return;
    }

    this.busyId.set(campaign.id);
    this.feedback.set(null);

    const request$ =
      pending.action === 'resubmit'
        ? this.ownerCampaigns.resubmit(campaign.id)
        : this.ownerCampaigns.submit(campaign.id);

    request$.subscribe({
      next: (response) => {
        // Update the row now: no manual reload needed.
        this.items.update((list) =>
          list.map((c) =>
            c.id === campaign.id
              ? {
                  ...c,
                  ...(response ?? {}),
                  status: response?.status ?? 'PendingReview',
                  decisionReason: null,
                }
              : c
          )
        );
        this.dropTierInfo(campaign.id);
        this.busyId.set(null);
        this.confirm.set(null);
        this.toast.showSuccess(
          pending.action === 'resubmit'
            ? `"${campaign.title}" was resubmitted and is now pending review.`
            : `"${campaign.title}" was submitted and is now pending review.`
        );
      },
      error: (err: unknown) => {
        this.busyId.set(null);
        this.confirm.set(null);
        this.handleActionError(campaign, pending.action, err);
      },
    });
  }

  dismissFeedback(): void {
    this.feedback.set(null);
  }

  /** Re-check the reward tiers of one campaign (after a failed check). */
  recheckTiers(campaign: CampaignResponse): void {
    if (this.busyId() !== null) {
      return;
    }

    this.setTier(campaign.id, 'loading');
    this.runTierChecks([campaign.id], this.tierGeneration);
  }

  fundingStage(campaign: CampaignResponse): FundingStage {
    return FUNDING_STAGES[campaign.status];
  }

  /** Reward-tier state of a Draft / Rejected row; undefined for other statuses. */
  tierInfo(campaign: CampaignResponse): TierInfo | undefined {
    return this.tiers()[campaign.id];
  }

  /** Submit / resubmit needs at least one known reward tier and no running request. */
  canSubmit(campaign: CampaignResponse): boolean {
    const info = this.tierInfo(campaign);

    return (
      this.busyId() === null &&
      reviewActionFor(campaign.status) !== null &&
      typeof info === 'number' &&
      info > 0
    );
  }

  /** All actions of the campaign whose request is running are locked. */
  isLocked(campaign: CampaignResponse): boolean {
    return this.busyId() === campaign.id;
  }

  private applyItems(list: readonly CampaignResponse[]): void {
    this.items.set(list);
    this.table.set(list.length === 0 ? 'empty' : 'ready');
    this.error.set(null);
    this.reconcileConfirmation();
    this.checkTiers(list);
  }

  /** A reload can show that the campaign no longer allows the pending action. */
  private reconcileConfirmation(): void {
    const pending = this.confirm();

    if (!pending || this.busyId() !== null) {
      return;
    }

    const campaign = this.items().find((c) => c.id === pending.id);

    if (campaign && reviewActionFor(campaign.status) === pending.action) {
      return;
    }

    this.confirm.set(null);
    this.feedback.set({
      kind: 'warning',
      title: 'The campaign changed',
      message: campaign
        ? `"${campaign.title}" is now ${campaign.status}, so it can no longer be ${pending.action === 'resubmit' ? 'resubmitted' : 'submitted'}.`
        : 'That campaign is no longer in your list.',
      details: [],
    });
  }

  private checkTiers(list: readonly CampaignResponse[]): void {
    this.tierSubs.unsubscribe();
    this.tierSubs = new Subscription();
    this.tierGeneration += 1;

    const ids = list
      .filter((c) => reviewActionFor(c.status) !== null)
      .map((c) => c.id);

    this.tiers.set(Object.fromEntries(ids.map((id) => [id, 'loading'])));

    this.runTierChecks(ids, this.tierGeneration);
  }

  /**
   * The list API has no tier information, so each Draft / Rejected campaign
   * asks the campaign details API for its tiers. Submit stays disabled until
   * at least one tier is known.
   */
  private runTierChecks(ids: readonly number[], generation: number): void {
    if (ids.length === 0) {
      return;
    }

    this.tierSubs.add(
      from(ids)
        .pipe(
          mergeMap(
            (id) =>
              this.campaigns.getDetails(id, { skipErrorToast: true }).pipe(
                map((details) => ({ id, details })),
                catchError(() => of({ id, details: null }))
              ),
            TIER_CHECK_CONCURRENCY
          )
        )
        .subscribe(({ id, details }) => {
          if (generation !== this.tierGeneration) {
            return;
          }

          if (!details) {
            this.setTier(id, 'error');
            return;
          }

          // The details show the live status: fix a stale row at once.
          const current = this.items().find((c) => c.id === id);

          if (current && current.status !== details.status) {
            this.items.update((list) =>
              list.map((c) =>
                c.id === id ? { ...c, status: details.status } : c
              )
            );
            this.reconcileConfirmation();
          }

          if (reviewActionFor(details.status) === null) {
            this.dropTierInfo(id);
            return;
          }

          this.setTier(id, details.rewardTiers.length);
        })
    );
  }

  private setTier(id: number, info: TierInfo): void {
    this.tiers.update((map) => ({ ...map, [id]: info }));
  }

  private dropTierInfo(id: number): void {
    this.tiers.update((map) => {
      const { [id]: _removed, ...rest } = map;

      return rest;
    });
  }

  private handleActionError(
    campaign: CampaignResponse,
    action: ReviewAction,
    err: unknown
  ): void {
    const { message, fieldMessages, status } = this.describe(err);
    const verb = action === 'resubmit' ? 'resubmitted' : 'submitted';

    if (status === 409) {
      this.feedback.set({
        kind: 'warning',
        title: `"${campaign.title}" could not be ${verb}`,
        message,
        details: [],
      });
    } else {
      this.feedback.set({
        kind: 'danger',
        title: `"${campaign.title}" could not be ${verb}`,
        message,
        details: fieldMessages,
      });
    }

    // The status or the tiers changed under us: refresh both.
    if (status !== null && RESYNC_STATUS_CODES.includes(status)) {
      this.load('refresh');
    }
  }

  private describe(err: unknown): {
    message: string;
    fieldMessages: string[];
    status: number | null;
  } {
    const http = err instanceof HttpErrorResponse ? err : null;

    if (http?.status === 0) {
      return {
        message:
          'Unable to connect to the server. Check your connection and try again.',
        fieldMessages: [],
        status: 0,
      };
    }

    const parsed = parseProblemDetails(err);

    return {
      message: parsed.detail,
      fieldMessages: Object.values(parsed.fieldErrors).flat(),
      status: http?.status ?? null,
    };
  }
}
