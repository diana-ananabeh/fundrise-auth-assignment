import { provideHttpClient } from '@angular/common/http';

import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';

import {
  Directive,
  input,
} from '@angular/core';

import {
  ComponentFixture,
  TestBed,
} from '@angular/core/testing';

import type {
  ChartData,
  ChartOptions,
} from 'chart.js';

import { BaseChartDirective } from 'ng2-charts';

import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
} from 'vitest';

import { environment } from '../../../../../environments/environment';

import type {
  CampaignResponse,
} from '../../../../core/models/campaign.models';

import type {
  OwnerRaisedPerDayResponse,
  OwnerPledgesPerTierResponse,
} from '../../../../core/models/dashboard.models';

import { OwnerDashboardComponent } from './owner-dashboard.component';

import { OwnerDashboardChartsComponent } from './owner-dashboard-charts.component';

// Stub Chart.js canvas rendering during unit tests.

@Directive({
  selector: 'canvas[baseChart]',
  standalone: true,
})
class ChartStubDirective {
  readonly type = input<string>();

  readonly data = input<ChartData<'line' | 'bar'>>();

  readonly options = input<ChartOptions<'line' | 'bar'>>();
}

describe('OwnerDashboardComponent', () => {
  let fixture: ComponentFixture<OwnerDashboardComponent>;

  let component: OwnerDashboardComponent;

  let httpMock: HttpTestingController;

  const campaignsUrl =
    `${environment.apiUrl}/campaigns/mine`;

  const raisedUrl =
    `${environment.apiUrl}/owner/dashboard/raised-per-day`;

  const pledgesUrl =
    `${environment.apiUrl}/owner/dashboard/pledges-per-tier`;

  const firstCampaign: CampaignResponse = {
    id: 1,
    title: 'Education Campaign',
    summary: 'Education support',
    story: 'Support education.',
    categoryId: 1,
    goal: 1000,
    durationDays: 30,
    coverImageUrl: null,
    status: 'Live',
    createdAt: '2026-12-01T00:00:00Z',
    submittedAt: '2026-12-02T00:00:00Z',
    launchedAt: '2026-12-03T00:00:00Z',
    endDate: '2027-01-02T00:00:00Z',
    decisionReason: null,
    raisedAmount: 0,
    backersCount: 0,
    categoryName: 'Education',
    percentFunded: 0,
  };

  const secondCampaign: CampaignResponse = {
    ...firstCampaign,
    id: 2,
    title: 'Community Campaign',
  };

  const raised: OwnerRaisedPerDayResponse[] = [
    {
      campaignId: 1,
      campaignTitle: firstCampaign.title,
      days: [
        {
          date: '2026-12-15',
          amountRaised: 150,
        },
      ],
    },
    {
      campaignId: 2,
      campaignTitle: secondCampaign.title,
      days: [
        {
          date: '2026-12-16',
          amountRaised: 250,
        },
      ],
    },
  ];

  const pledges: OwnerPledgesPerTierResponse[] = [
    {
      campaignId: 1,
      campaignTitle: firstCampaign.title,
      tiers: [
        {
          rewardTierId: 10,
          title: 'Gold',
          pledgesCount: 5,
        },
      ],
    },
    {
      campaignId: 2,
      campaignTitle: secondCampaign.title,
      tiers: [
        {
          rewardTierId: 20,
          title: 'Silver',
          pledgesCount: 0,
        },
      ],
    },
  ];

  function expectCampaignPage(page: number) {
    return httpMock.expectOne(
      (request) =>
        request.url === campaignsUrl &&
        request.params.get('page') === String(page)
    );
  }

  function flushCampaigns(
    items: CampaignResponse[] = [
      firstCampaign,
      secondCampaign,
    ]
  ): void {
    expectCampaignPage(1).flush({
      items,
      totalCount: items.length,
      page: 1,
      pageSize: 50,
      totalPages: items.length > 0 ? 1 : 0,
    });
  }

  function flushDashboard(): void {
    flushCampaigns();

    httpMock.expectOne(raisedUrl).flush(raised);

    httpMock.expectOne(pledgesUrl).flush(pledges);

    fixture.detectChanges();
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        OwnerDashboardComponent,
      ],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    })
      .overrideComponent(
        OwnerDashboardChartsComponent,
        {
          remove: {
            imports: [BaseChartDirective],
          },
          add: {
            imports: [ChartStubDirective],
          },
        }
      )
      .compileComponents();

    fixture = TestBed.createComponent(
      OwnerDashboardComponent
    );

    component = fixture.componentInstance;

    httpMock = TestBed.inject(HttpTestingController);

    fixture.detectChanges();
  });

  afterEach(() => httpMock.verify());

  it('should load the dashboard and show a loading state', () => {
    expect(component.loading()).toBe(true);

    expect(fixture.nativeElement.textContent)
      .toContain('Loading campaign statistics');

    flushDashboard();

    expect(component.loading()).toBe(false);
  });

  it('should select the first owner campaign by default', () => {
    flushDashboard();

    expect(component.campaigns()).toEqual([
      firstCampaign,
      secondCampaign,
    ]);

    expect(component.selectedCampaignId()).toBe(1);

    expect(component.dailyFunding())
      .toEqual(raised[0].days);

    expect(component.rewardTierPledges())
      .toEqual(pledges[0].tiers);

    const selector: HTMLSelectElement =
      fixture.nativeElement.querySelector('#campaign-select');

    expect(selector.options.length).toBe(2);

    expect(selector.value).toBe('1');
  });

  it('should update both datasets without new API requests', () => {
    flushDashboard();

    const selector: HTMLSelectElement =
      fixture.nativeElement.querySelector('#campaign-select');

    selector.value = '2';

    selector.dispatchEvent(new Event('change'));

    fixture.detectChanges();

    expect(component.selectedCampaignId()).toBe(2);

    expect(component.dailyFunding())
      .toEqual(raised[1].days);

    expect(component.rewardTierPledges())
      .toEqual(pledges[1].tiers);

    expect(
      component.rewardTierPledges()[0].pledgesCount
    ).toBe(0);

    httpMock.expectNone(() => true);
  });

  it('should reject a campaign ID that does not belong to the owner', () => {
    flushDashboard();

    component.selectCampaign('999');

    expect(component.selectedCampaignId()).toBe(1);

    httpMock.expectNone(() => true);
  });

  it('should load campaigns across multiple pages', () => {
    const firstPage = expectCampaignPage(1);

    expect(firstPage.request.params.get('pageSize'))
      .toBe('50');

    firstPage.flush({
      items: [firstCampaign],
      totalCount: 2,
      page: 1,
      pageSize: 1,
      totalPages: 2,
    });

    expectCampaignPage(2).flush({
      items: [secondCampaign],
      totalCount: 2,
      page: 2,
      pageSize: 1,
      totalPages: 2,
    });

    httpMock.expectOne(raisedUrl).flush(raised);

    httpMock.expectOne(pledgesUrl).flush(pledges);

    fixture.detectChanges();

    expect(component.campaigns()).toEqual([
      firstCampaign,
      secondCampaign,
    ]);
  });

  it('should display an empty state when the owner has no campaigns', () => {
    flushCampaigns([]);

    httpMock.expectOne(raisedUrl).flush([]);

    httpMock.expectOne(pledgesUrl).flush([]);

    fixture.detectChanges();

    expect(component.selectedCampaignId()).toBeNull();

    expect(fixture.nativeElement.textContent)
      .toContain('No campaigns yet');

    expect(
      fixture.nativeElement.querySelector('#campaign-select')
    ).toBeNull();
  });

  it('should handle a selected campaign without statistics', () => {
    flushCampaigns();

    httpMock.expectOne(raisedUrl).flush([]);

    httpMock.expectOne(pledgesUrl).flush([]);

    fixture.detectChanges();

    expect(component.dailyFunding()).toEqual([]);

    expect(component.rewardTierPledges()).toEqual([]);

    expect(fixture.nativeElement.textContent)
      .toContain('No funding activity');

    expect(fixture.nativeElement.textContent)
      .toContain('No reward-tier statistics');
  });

  it('should display an API error and allow retry', () => {
    flushCampaigns();

    httpMock.expectOne(pledgesUrl).flush(pledges);

    httpMock.expectOne(raisedUrl).flush(
      {
        detail: 'Unable to load funding statistics.',
      },
      {
        status: 500,
        statusText: 'Internal Server Error',
      }
    );

    fixture.detectChanges();

    expect(component.loading()).toBe(false);

    expect(component.error())
      .toBe('Unable to load funding statistics.');

    component.loadDashboard();

    flushDashboard();

    expect(component.error()).toBeNull();

    expect(component.selectedCampaignId()).toBe(1);
  });

  it('should cancel pending requests when the page is destroyed', () => {
    const campaignsRequest = expectCampaignPage(1);

    const raisedRequest = httpMock.expectOne(raisedUrl);

    const pledgesRequest = httpMock.expectOne(pledgesUrl);

    fixture.destroy();

    expect(campaignsRequest.cancelled).toBe(true);

    expect(raisedRequest.cancelled).toBe(true);

    expect(pledgesRequest.cancelled).toBe(true);
  });

  // Commit 4: Additional dashboard integration tests.

  it('should not display statistics for campaigns outside the owner campaign list', () => {
    flushCampaigns([firstCampaign]);

    httpMock.expectOne(raisedUrl).flush([
      {
        campaignId: 999,
        campaignTitle: 'Another Campaign',
        days: [
          {
            date: '2026-12-18',
            amountRaised: 9000,
          },
        ],
      },
    ]);

    httpMock.expectOne(pledgesUrl).flush([
      {
        campaignId: 999,
        campaignTitle: 'Another Campaign',
        tiers: [
          {
            rewardTierId: 999,
            title: 'Another Reward Tier',
            pledgesCount: 100,
          },
        ],
      },
    ]);

    fixture.detectChanges();

    expect(component.campaigns())
      .toEqual([firstCampaign]);

    expect(component.selectedCampaignId()).toBe(1);

    expect(component.dailyFunding()).toEqual([]);

    expect(component.rewardTierPledges()).toEqual([]);

    const selector: HTMLSelectElement =
      fixture.nativeElement.querySelector('#campaign-select');

    expect(selector.options.length).toBe(1);

    expect(selector.value).toBe('1');

    expect(fixture.nativeElement.textContent)
      .not.toContain('Another Campaign');

    expect(fixture.nativeElement.textContent)
      .not.toContain('Another Reward Tier');

    expect(fixture.nativeElement.textContent)
      .toContain('No funding activity');

    expect(fixture.nativeElement.textContent)
      .toContain('No reward-tier statistics');

    httpMock.expectNone(() => true);
  });

  it('should display reward-tier statistics when daily funding is unavailable', () => {
    flushCampaigns([firstCampaign]);

    httpMock.expectOne(raisedUrl).flush([]);

    httpMock.expectOne(pledgesUrl).flush([
      pledges[0],
    ]);

    fixture.detectChanges();

    expect(component.selectedCampaignId()).toBe(1);

    expect(component.dailyFunding()).toEqual([]);

    expect(component.rewardTierPledges())
      .toEqual(pledges[0].tiers);

    expect(fixture.nativeElement.textContent)
      .toContain('No funding activity');

    expect(fixture.nativeElement.textContent)
      .not.toContain('No reward-tier statistics');

    expect(
      fixture.nativeElement.querySelector(
        '[data-testid="daily-funding-chart"]'
      )
    ).toBeNull();

    expect(
      fixture.nativeElement.querySelector(
        '[data-testid="reward-tier-chart"]'
      )
    ).not.toBeNull();

    expect(fixture.nativeElement.textContent)
      .toContain('Gold');

    httpMock.expectNone(() => true);
  });
});