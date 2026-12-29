import { CurrencyPipe } from '@angular/common';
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
import {
  Subscription,
  catchError,
  from,
  map,
  mergeMap,
  of,
} from 'rxjs';

import { parseProblemDetails } from '../../../../core/errors';
import { LanguageService } from '../../../../core/i18n/language.service';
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

export const MY_CAMPAIGNS_PAGE_SIZE = 10;

const TIER_CHECK_CONCURRENCY = 4;
const RESYNC_STATUS_CODES: readonly number[] = [400, 403, 404, 409];

export type ReviewAction = 'submit' | 'resubmit';
export type FundingStage = 'open' | 'closed' | 'unpublished';
export type TableState = 'loading' | 'ready' | 'empty' | 'error';
export type TierInfo = 'loading' | 'error' | number;

const FUNDING_STAGES: Readonly<Record<CampaignStatus, FundingStage>> = {
  Draft: 'unpublished',
  PendingReview: 'unpublished',
  Rejected: 'unpublished',
  Live: 'open',
  Successful: 'open',
  Failed: 'closed',
  Cancelled: 'closed',
};

export interface PendingConfirmation {
  readonly id: number;
  readonly action: ReviewAction;
}

export interface ActionFeedback {
  readonly kind: 'warning' | 'danger';
  readonly title: string;
  readonly message: string;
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

@Component({
  selector: 'app-my-campaigns',
  standalone: true,
  imports: [
    CurrencyPipe,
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
  readonly i18n = inject(LanguageService);

  private readonly ownerCampaigns = inject(OwnerCampaignService);
  private readonly campaigns = inject(CampaignService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  readonly items = signal<readonly CampaignResponse[]>([]);
  readonly busyId = signal<number | null>(null);
  readonly table = signal<TableState>('loading');
  readonly error = signal<string | null>(null);

  readonly page = signal(1);
  readonly totalPages = signal(1);
  readonly refreshing = signal(false);

  readonly tiers = signal<Readonly<Record<number, TierInfo>>>({});
  readonly confirm = signal<PendingConfirmation | null>(null);
  readonly feedback = signal<ActionFeedback | null>(null);

  private readonly dateFormatter = computed(() =>
    new Intl.DateTimeFormat(
      this.i18n.lang() === 'ar' ? 'ar-JO' : 'en-US',
      {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      },
    ),
  );

  readonly confirmCampaign = computed(() => {
    const pending = this.confirm();

    return pending
      ? this.items().find((campaign) => campaign.id === pending.id) ?? null
      : null;
  });

  readonly confirmTitle = computed(() =>
    this.i18n.t(
      this.confirm()?.action === 'resubmit'
        ? 'ownerCampaigns.resubmitTitle'
        : 'ownerCampaigns.submitTitle',
    ),
  );

  readonly confirmMessage = computed(() => {
    const pending = this.confirm();
    const campaign = this.confirmCampaign();

    if (!pending || !campaign) {
      return '';
    }

    return this.i18n.format(
      pending.action === 'resubmit'
        ? 'ownerCampaigns.resubmitMessage'
        : 'ownerCampaigns.submitMessage',
      { title: campaign.title },
    );
  });

  readonly confirmText = computed(() =>
    this.i18n.t(
      this.confirm()?.action === 'resubmit'
        ? 'ownerCampaigns.resubmit'
        : 'ownerCampaigns.submit',
    ),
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

  dateLabel(value: string | null | undefined): string {
    if (!value) {
      return '—';
    }

    const date = new Date(value);

    return Number.isNaN(date.getTime())
      ? '—'
      : this.dateFormatter().format(date);
  }

  categoryLabel(name: string | null | undefined): string {
    return name
      ? this.i18n.categoryLabel(name)
      : this.i18n.t('ownerCampaigns.uncategorized');
  }

  backerLabel(count: number): string {
    return this.i18n.t(
      count === 1
        ? 'ownerCampaigns.backer'
        : 'ownerCampaigns.backers',
    );
  }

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
            this.feedback.set({
              kind: 'danger',
              title: this.i18n.t('ownerCampaigns.refreshError'),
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

  askConfirmation(campaign: CampaignResponse): void {
    const action = reviewActionFor(campaign.status);

    if (action === null || !this.canSubmit(campaign)) {
      return;
    }

    this.feedback.set(null);
    this.confirm.set({ id: campaign.id, action });
  }

  cancelConfirmation(): void {
    if (this.busyId() !== null) {
      return;
    }

    this.confirm.set(null);
  }

  confirmAction(): void {
    const pending = this.confirm();

    if (!pending || this.busyId() !== null) {
      return;
    }

    const campaign = this.items().find(
      (item) => item.id === pending.id,
    );

    if (!campaign) {
      this.confirm.set(null);
      return;
    }

    this.busyId.set(campaign.id);
    this.feedback.set(null);

    const request$ = pending.action === 'resubmit'
      ? this.ownerCampaigns.resubmit(campaign.id)
      : this.ownerCampaigns.submit(campaign.id);

    request$.subscribe({
      next: (response) => {
        this.items.update((list) =>
          list.map((item) =>
            item.id === campaign.id
              ? {
                  ...item,
                  ...(response ?? {}),
                  status: response?.status ?? 'PendingReview',
                  decisionReason: null,
                }
              : item,
          ),
        );

        this.dropTierInfo(campaign.id);
        this.busyId.set(null);
        this.confirm.set(null);

        this.toast.showSuccess(
          this.i18n.format(
            pending.action === 'resubmit'
              ? 'ownerCampaigns.resubmitSuccess'
              : 'ownerCampaigns.submitSuccess',
            { title: campaign.title },
          ),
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

  tierInfo(campaign: CampaignResponse): TierInfo | undefined {
    return this.tiers()[campaign.id];
  }

  canSubmit(campaign: CampaignResponse): boolean {
    const info = this.tierInfo(campaign);

    return (
      this.busyId() === null &&
      reviewActionFor(campaign.status) !== null &&
      typeof info === 'number' &&
      info > 0
    );
  }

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

  private reconcileConfirmation(): void {
    const pending = this.confirm();

    if (!pending || this.busyId() !== null) {
      return;
    }

    const campaign = this.items().find(
      (item) => item.id === pending.id,
    );

    if (campaign && reviewActionFor(campaign.status) === pending.action) {
      return;
    }

    this.confirm.set(null);

    // Keep the original English status wording; localize it in Arabic.
    const status = campaign
      ? this.i18n.lang() === 'ar'
        ? this.i18n.t(`shared.status.${campaign.status}`)
        : campaign.status
      : '';

    this.feedback.set({
      kind: 'warning',
      title: this.i18n.t('ownerCampaigns.changed'),
      message: campaign
        ? this.i18n.format(
            pending.action === 'resubmit'
              ? 'ownerCampaigns.changedResubmit'
              : 'ownerCampaigns.changedSubmit',
            { title: campaign.title, status },
          )
        : this.i18n.t('ownerCampaigns.missing'),
      details: [],
    });
  }

  private checkTiers(list: readonly CampaignResponse[]): void {
    this.tierSubs.unsubscribe();
    this.tierSubs = new Subscription();
    this.tierGeneration += 1;

    const ids = list
      .filter((campaign) => reviewActionFor(campaign.status) !== null)
      .map((campaign) => campaign.id);

    this.tiers.set(
      Object.fromEntries(ids.map((id) => [id, 'loading'])),
    );

    this.runTierChecks(ids, this.tierGeneration);
  }

  private runTierChecks(
    ids: readonly number[],
    generation: number,
  ): void {
    if (ids.length === 0) {
      return;
    }

    this.tierSubs.add(
      from(ids)
        .pipe(
          mergeMap(
            (id) =>
              this.campaigns
                .getDetails(id, { skipErrorToast: true })
                .pipe(
                  map((details) => ({ id, details })),
                  catchError(() => of({ id, details: null })),
                ),
            TIER_CHECK_CONCURRENCY,
          ),
        )
        .subscribe(({ id, details }) => {
          if (generation !== this.tierGeneration) {
            return;
          }

          if (!details) {
            this.setTier(id, 'error');
            return;
          }

          const current = this.items().find(
            (campaign) => campaign.id === id,
          );

          if (current && current.status !== details.status) {
            this.items.update((list) =>
              list.map((campaign) =>
                campaign.id === id
                  ? { ...campaign, status: details.status }
                  : campaign,
              ),
            );

            this.reconcileConfirmation();
          }

          if (reviewActionFor(details.status) === null) {
            this.dropTierInfo(id);
            return;
          }

          this.setTier(id, details.rewardTiers.length);
        }),
    );
  }

  private setTier(id: number, info: TierInfo): void {
    this.tiers.update((values) => ({ ...values, [id]: info }));
  }

  private dropTierInfo(id: number): void {
    this.tiers.update((values) => {
      const { [id]: _removed, ...rest } = values;
      return rest;
    });
  }

  private handleActionError(
    campaign: CampaignResponse,
    action: ReviewAction,
    err: unknown,
  ): void {
    const { message, fieldMessages, status } = this.describe(err);

    this.feedback.set({
      kind: status === 409 ? 'warning' : 'danger',
      title: this.i18n.format(
        action === 'resubmit'
          ? 'ownerCampaigns.resubmitError'
          : 'ownerCampaigns.submitError',
        { title: campaign.title },
      ),
      message,
      details: status === 409 ? [] : fieldMessages,
    });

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
        message: this.i18n.t('ownerCampaigns.connectionError'),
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