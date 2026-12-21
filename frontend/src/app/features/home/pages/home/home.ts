import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, of } from 'rxjs';
import type { CampaignListItemResponse } from '../../../../core/models/campaign.models';
import { CampaignService } from '../../../campaigns/services/campaign.service';
import { HwCtaBannerComponent } from '../../components/hw-cta-banner/hw-cta-banner.component';
import { HwFeaturedCampaignComponent } from '../../components/hw-featured-campaign/hw-featured-campaign.component';
import { HwHeroComponent } from '../../components/hw-hero/hw-hero.component';
import { HwHowItWorksComponent } from '../../components/hw-how-it-works/hw-how-it-works.component';
import { HwStatsBandComponent } from '../../components/hw-stats-band/hw-stats-band.component';

@Component({
  selector: 'app-home-page',
  standalone: true,
  imports: [
    HwHeroComponent,
    HwStatsBandComponent,
    HwFeaturedCampaignComponent,
    HwHowItWorksComponent,
    HwCtaBannerComponent,
  ],
  templateUrl: './home.html',
  styleUrl: './home.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomePage {
  private readonly campaigns = inject(CampaignService);

  readonly liveCampaigns = signal<CampaignListItemResponse[]>([]);
  readonly totalCount = signal(0);

  readonly featuredCampaign = computed(() => {
    const items = this.liveCampaigns();
    if (!items.length) return null;
    return items[0];
  });

  readonly totalBackers = computed(() =>
    this.liveCampaigns().reduce((sum, c) => sum + (c.backersCount || 0), 0)
  );

  readonly totalRaised = computed(() =>
    this.liveCampaigns().reduce((sum, c) => sum + (c.raisedAmount || 0), 0)
  );

  readonly avgFunded = computed(() => {
    const items = this.liveCampaigns();
    if (!items.length) return 0;
    const total = items.reduce((sum, c) => sum + (c.percentFunded || 0), 0);
    return Math.round(total / items.length);
  });

  constructor() {
    this.campaigns
      .list({ status: 'Live', sort: 'MostFunded', page: 1, pageSize: 12 })
      .pipe(
        catchError(() => of(null)),
        takeUntilDestroyed()
      )
      .subscribe((res) => {
        if (!res) return;
        this.liveCampaigns.set(res.items);
        this.totalCount.set(res.totalCount);
      });
  }
}
