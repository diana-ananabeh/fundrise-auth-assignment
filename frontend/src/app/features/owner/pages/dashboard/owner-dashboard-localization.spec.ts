import { Directive, input } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import type { ChartData, ChartOptions } from 'chart.js';
import { BaseChartDirective } from 'ng2-charts';

import { LanguageService } from '../../../../core/i18n/language.service';
import type {
  CampaignResponse,
} from '../../../../core/models/campaign.models';
import { OwnerCampaignService } from '../../services/owner-campaign.service';
import { OwnerDashboardService } from '../../services/owner-dashboard.service';
import { OwnerDashboardComponent } from './owner-dashboard.component';
import { OwnerDashboardChartsComponent } from './owner-dashboard-charts.component';

@Directive({
  selector: 'canvas[baseChart]',
  standalone: true,
})
class ChartStubDirective {
  readonly type = input<string>();
  readonly data = input<ChartData<'line' | 'bar'>>();
  readonly options = input<ChartOptions<'line' | 'bar'>>();
}

describe('Owner dashboard localization', () => {
  let savedLanguage: string | null;
  let savedHtmlLanguage: string | null;
  let savedDirection: string | null;

  const campaign: CampaignResponse = {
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
    raisedAmount: 250.75,
    backersCount: 5,
    categoryName: 'Education',
    percentFunded: 25.075,
  };

  const getMine = vi.fn();
  const getRaisedPerDay = vi.fn();
  const getPledgesPerTier = vi.fn();

  beforeEach(async () => {
    savedLanguage = localStorage.getItem('fundrise_lang');
    savedHtmlLanguage = document.documentElement.getAttribute('lang');
    savedDirection = document.documentElement.getAttribute('dir');

    localStorage.setItem('fundrise_lang', 'en');

    getMine.mockReset().mockReturnValue(of({
      items: [campaign],
      totalCount: 1,
      page: 1,
      pageSize: 50,
      totalPages: 1,
    }));

    getRaisedPerDay.mockReset().mockReturnValue(of([
      {
        campaignId: 1,
        campaignTitle: campaign.title,
        days: [
          {
            date: '2026-12-16',
            amountRaised: 250.75,
          },
        ],
      },
    ]));

    getPledgesPerTier.mockReset().mockReturnValue(of([
      {
        campaignId: 1,
        campaignTitle: campaign.title,
        tiers: [
          {
            rewardTierId: 10,
            title: 'Premium Supporter',
            pledgesCount: 0,
          },
        ],
      },
    ]));

    await TestBed.configureTestingModule({
      imports: [
        OwnerDashboardComponent,
        OwnerDashboardChartsComponent,
      ],
      providers: [
        {
          provide: OwnerCampaignService,
          useValue: { getMine },
        },
        {
          provide: OwnerDashboardService,
          useValue: {
            getRaisedPerDay,
            getPledgesPerTier,
          },
        },
      ],
    })
      .overrideComponent(OwnerDashboardChartsComponent, {
        remove: {
          imports: [BaseChartDirective],
        },
        add: {
          imports: [ChartStubDirective],
        },
      })
      .compileComponents();

    TestBed.inject(LanguageService).lang.set('en');
  });

  afterEach(() => {
    TestBed.resetTestingModule();

    if (savedLanguage === null) {
      localStorage.removeItem('fundrise_lang');
    } else {
      localStorage.setItem('fundrise_lang', savedLanguage);
    }

    restoreAttribute('lang', savedHtmlLanguage);
    restoreAttribute('dir', savedDirection);
  });

  function restoreAttribute(
    name: string,
    value: string | null,
  ): void {
    if (value === null) {
      document.documentElement.removeAttribute(name);
    } else {
      document.documentElement.setAttribute(name, value);
    }
  }

  it('translates the dashboard without reloading data or changing selection', () => {
    const fixture = TestBed.createComponent(OwnerDashboardComponent);
    const component = fixture.componentInstance;
    const language = TestBed.inject(LanguageService);

    fixture.detectChanges();

    expect(fixture.nativeElement.textContent)
      .toContain('Campaign overview');
    expect(component.selectedCampaignId()).toBe(1);

    language.lang.set('ar');
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent)
      .toContain('نظرة عامة على الحملات');
    expect(fixture.nativeElement.textContent)
      .toContain('اختيار الحملة');
    expect(fixture.nativeElement.textContent)
      .toContain('Education Campaign');

    expect(component.selectedCampaignId()).toBe(1);
    expect(component.dailyFunding()[0].amountRaised).toBe(250.75);
    expect(component.rewardTierPledges()[0].pledgesCount).toBe(0);

    expect(getMine).toHaveBeenCalledTimes(1);
    expect(getRaisedPerDay).toHaveBeenCalledTimes(1);
    expect(getPledgesPerTier).toHaveBeenCalledTimes(1);

    language.lang.set('en');
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent)
      .toContain('Campaign overview');
    expect(getMine).toHaveBeenCalledTimes(1);
  });

  it('translates chart labels and dates while preserving source data and reward names', () => {
    const fixture = TestBed.createComponent(
      OwnerDashboardChartsComponent,
    );
    const component = fixture.componentInstance;
    const language = TestBed.inject(LanguageService);

    const days = [
      { date: '2026-12-16', amountRaised: 250.75 },
      { date: '2026-12-15', amountRaised: 0 },
    ];
    const tiers = [
      {
        rewardTierId: 10,
        title: 'Premium Supporter',
        pledgesCount: 0,
      },
    ];

    fixture.componentRef.setInput('dailyFunding', days);
    fixture.componentRef.setInput('rewardTierPledges', tiers);
    fixture.detectChanges();

    expect(component.dailyChartData().labels)
      .toEqual(['2026-12-15', '2026-12-16']);

    language.lang.set('ar');
    fixture.detectChanges();

    expect(component.dailyChartData().datasets[0].label)
      .toBe('المبلغ المجموع (USD)');
    expect(component.tierChartData().datasets[0].label)
      .toBe('التبرعات');

    const formatter = new Intl.DateTimeFormat('ar-JO', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC',
    });

    expect(component.dailyChartData().labels).toEqual([
      formatter.format(new Date('2026-12-15T00:00:00Z')),
      formatter.format(new Date('2026-12-16T00:00:00Z')),
    ]);

    expect(component.dailyChartData().datasets[0].data)
      .toEqual([0, 250.75]);
    expect(component.tierChartData().labels)
      .toEqual(['Premium Supporter']);
    expect(component.tierChartData().datasets[0].data)
      .toEqual([0]);

    expect(days[0].date).toBe('2026-12-16');
    expect(fixture.nativeElement.textContent)
      .toContain('عدد التبرعات لجميع مستويات المكافآت يساوي صفرًا.');

    expect(component.dateLabel('2026-02-30')).toBe('2026-02-30');
    expect(component.dateLabel('unknown')).toBe('unknown');

    language.lang.set('en');
    fixture.detectChanges();

    expect(component.dailyChartData().labels)
      .toEqual(['2026-12-15', '2026-12-16']);
    expect(component.tierChartData().datasets[0].label)
      .toBe('Pledges');
  });

  it('translates the empty dashboard state', () => {
    getMine.mockReturnValue(of({
      items: [],
      totalCount: 0,
      page: 1,
      pageSize: 50,
      totalPages: 0,
    }));
    getRaisedPerDay.mockReturnValue(of([]));
    getPledgesPerTier.mockReturnValue(of([]));

    TestBed.inject(LanguageService).lang.set('ar');

    const fixture = TestBed.createComponent(OwnerDashboardComponent);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent)
      .toContain('لا توجد حملات بعد');
    expect(fixture.nativeElement.querySelector('#campaign-select'))
      .toBeNull();
  });
});