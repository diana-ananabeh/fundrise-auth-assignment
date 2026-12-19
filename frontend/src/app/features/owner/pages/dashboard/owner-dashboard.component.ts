import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';

import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import {
  EMPTY,
  Observable,
  expand,
  finalize,
  forkJoin,
  reduce,
} from 'rxjs';

import { parseProblemDetails } from '../../../../core/errors';

import type {
  CampaignResponse,
} from '../../../../core/models/campaign.models';

import type {
  OwnerRaisedPerDayResponse,
  OwnerPledgesPerTierResponse,
} from '../../../../core/models/dashboard.models';

import { StateMessageComponent } from '../../../../shared/ui/state-message/state-message';

import { OwnerCampaignService } from '../../services/owner-campaign.service';
import { OwnerDashboardService } from '../../services/owner-dashboard.service';

import { OwnerDashboardChartsComponent } from './owner-dashboard-charts.component';

@Component({
  selector: 'app-owner-dashboard',
  standalone: true,
  imports: [
    StateMessageComponent,
    OwnerDashboardChartsComponent,
  ],
  templateUrl: './owner-dashboard.component.html',
  styleUrl: './owner-dashboard.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OwnerDashboardComponent implements OnInit {
  private readonly campaignService =
    inject(OwnerCampaignService);

  private readonly dashboardService =
    inject(OwnerDashboardService);

  private readonly destroyRef = inject(DestroyRef);

  readonly campaigns = signal<CampaignResponse[]>([]);

  readonly selectedCampaignId = signal<number | null>(null);

  readonly raisedPerDay =
    signal<OwnerRaisedPerDayResponse[]>([]);

  readonly pledgesPerTier =
    signal<OwnerPledgesPerTierResponse[]>([]);

  readonly loading = signal(false);

  readonly error = signal<string | null>(null);

  // Find the selected campaign.

  readonly selectedCampaign = computed(() =>
    this.campaigns().find(
      (campaign) =>
        campaign.id === this.selectedCampaignId()
    ) ?? null
  );

  // Filter daily funding locally.

  readonly dailyFunding = computed(() =>
    this.selectedCampaign() === null
      ? []
      : this.raisedPerDay().find(
          (item) =>
            item.campaignId === this.selectedCampaignId()
        )?.days ?? []
  );

  // Filter reward-tier pledges locally.

  readonly rewardTierPledges = computed(() =>
    this.selectedCampaign() === null
      ? []
      : this.pledgesPerTier().find(
          (item) =>
            item.campaignId === this.selectedCampaignId()
        )?.tiers ?? []
  );

  ngOnInit(): void {
    this.loadDashboard();
  }

  loadDashboard(): void {
    if (this.loading()) {
      return;
    }

    const previousSelection = this.selectedCampaignId();

    this.loading.set(true);
    this.error.set(null);

    this.campaigns.set([]);
    this.selectedCampaignId.set(null);
    this.raisedPerDay.set([]);
    this.pledgesPerTier.set([]);

    forkJoin({
      campaigns: this.loadAllCampaigns(),
      raised: this.dashboardService.getRaisedPerDay(),
      pledges: this.dashboardService.getPledgesPerTier(),
    })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false))
      )
      .subscribe({
        next: ({ campaigns, raised, pledges }) => {
          this.campaigns.set(campaigns);

          this.raisedPerDay.set(raised);

          this.pledgesPerTier.set(pledges);

          const selectedId = campaigns.some(
            (campaign) =>
              campaign.id === previousSelection
          )
            ? previousSelection
            : campaigns[0]?.id ?? null;

          this.selectedCampaignId.set(selectedId);
        },

        error: (error: unknown) => {
          this.error.set(
            parseProblemDetails(error).detail
          );
        },
      });
  }

  // Change campaign without additional API requests.

  selectCampaign(value: string): void {
    if (this.loading() || this.error() !== null) {
      return;
    }

    const campaignId = Number(value);

    if (
      !Number.isSafeInteger(campaignId) ||
      !this.campaigns().some(
        (campaign) => campaign.id === campaignId
      )
    ) {
      return;
    }

    this.selectedCampaignId.set(campaignId);
  }

  // Retrieve all pages of the owner's campaigns.

  private loadAllCampaigns(): Observable<CampaignResponse[]> {
    const pageSize = 50;

    return this.campaignService.getMine(1, pageSize).pipe(
      expand((response) =>
        response.page < response.totalPages
          ? this.campaignService.getMine(
              response.page + 1,
              pageSize
            )
          : EMPTY
      ),

      reduce(
        (campaigns, response) => [
          ...campaigns,
          ...response.items,
        ],
        [] as CampaignResponse[]
      )
    );
  }
}