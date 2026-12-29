import {
  Component,
  Directive,
  input,
} from '@angular/core';
import {
  TestBed,
} from '@angular/core/testing';
import type { ChartData, ChartOptions } from 'chart.js';
import { BaseChartDirective } from 'ng2-charts';
import { of } from 'rxjs';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { LanguageService } from '../../../../core/i18n/language.service';
import { AdminDashboardService } from '../../services/admin-dashboard.service';

import { AdminDashboardComponent } from './admin-dashboard.component';
import { AdminDashboardChartsComponent } from './admin-dashboard-charts.component';

@Component({
  selector: 'app-admin-dashboard-charts',
  standalone: true,
  template: '',
})
class DashboardChartsStub {}

@Directive({
  selector: 'canvas[baseChart]',
  standalone: true,
})
class ChartStub {
  readonly type = input<string>();
  readonly data = input<ChartData<'bar'>>();
  readonly options = input<ChartOptions<'bar'>>();
}

describe('Admin dashboard localization', () => {
  let savedLanguage: string | null;
  let originalLang: string;
  let originalDir: string;

  const service = {
    getKpis: vi.fn(),
    getRaisedPerMonth: vi.fn(),
    getCampaignFunding: vi.fn(),
  };

  beforeEach(async () => {
    savedLanguage = localStorage.getItem('fundrise_lang');
    originalLang = document.documentElement.lang;
    originalDir = document.documentElement.dir;

    localStorage.setItem('fundrise_lang', 'en');
    vi.resetAllMocks();

    service.getKpis.mockReturnValue(
      of({
        liveCampaigns: 12,
        raisedThisMonth: 1250.75,
        successRate: 66.67,
        backersThisMonth: 8,
      }),
    );

    service.getRaisedPerMonth.mockReturnValue(
      of([{ month: '2026-12', amountRaised: 1250.75 }]),
    );

    service.getCampaignFunding.mockReturnValue(
      of([
        {
          campaignId: 1,
          title: 'Community garden',
          goal: 100,
          raisedAmount: 125,
          percentFunded: 125,
          endDate: '2026-12-30T00:00:00Z',
        },
      ]),
    );

    await TestBed.configureTestingModule({
      imports: [
        AdminDashboardComponent,
        AdminDashboardChartsComponent,
      ],
      providers: [
        {
          provide: AdminDashboardService,
          useValue: service,
        },
      ],
    })
      .overrideComponent(AdminDashboardComponent, {
        remove: {
          imports: [AdminDashboardChartsComponent],
        },
        add: {
          imports: [DashboardChartsStub],
        },
      })
      .overrideComponent(AdminDashboardChartsComponent, {
        remove: {
          imports: [BaseChartDirective],
        },
        add: {
          imports: [ChartStub],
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

    document.documentElement.lang = originalLang;
    document.documentElement.dir = originalDir;
  });

  it('translates KPI labels without changing values or reloading data', () => {
    const fixture =
      TestBed.createComponent(AdminDashboardComponent);

    fixture.detectChanges();

    const value = (id: string): string =>
      fixture.nativeElement
        .querySelector(`[data-testid="${id}"]`)
        .textContent.trim();

    expect(value('raised-this-month')).toBe('$1,250.75');

    TestBed.inject(LanguageService).lang.set('ar');
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain(
      'نظرة عامة على المنصة',
    );
    expect(fixture.nativeElement.textContent).toContain(
      'الداعمون هذا الشهر',
    );

    expect(value('live-campaigns')).toBe('12');
    expect(value('raised-this-month')).toBe('$1,250.75');
    expect(value('success-rate')).toBe('66.67%');
    expect(value('backers-this-month')).toBe('8');

    expect(service.getKpis).toHaveBeenCalledTimes(1);
  });

  it('translates chart labels and months while preserving titles and amounts', () => {
    const fixture =
      TestBed.createComponent(AdminDashboardChartsComponent);

    fixture.detectChanges();

    const component = fixture.componentInstance;
    const i18n = TestBed.inject(LanguageService);

    expect(component.monthlyData().labels).toEqual([
      '2026-12',
    ]);

    i18n.lang.set('ar');
    fixture.detectChanges();

    expect(
      component.monthlyData().datasets[0].label,
    ).toBe('المبلغ المجموع (USD)');

    expect(
      component.fundingData().datasets[0].label,
    ).toBe('نسبة التمويل (%)');

    expect(component.monthlyData().labels).not.toEqual([
      '2026-12',
    ]);

    expect(
      component.monthlyData().datasets[0].data,
    ).toEqual([1250.75]);

    expect(
      component.fundingData().datasets[0].data,
    ).toEqual([125]);

    expect(component.fundingData().labels).toEqual([
      'Community garden',
    ]);

    expect(fixture.nativeElement.textContent).toContain(
      'عرض بيانات التمويل الشهري',
    );
    expect(fixture.nativeElement.textContent).toContain(
      '125%',
    );

    expect(component.monthLabel('unexpected')).toBe(
      'unexpected',
    );

    expect(service.getRaisedPerMonth).toHaveBeenCalledTimes(1);
    expect(service.getCampaignFunding).toHaveBeenCalledTimes(1);

    i18n.lang.set('en');
    fixture.detectChanges();

    expect(component.monthlyData().labels).toEqual([
      '2026-12',
    ]);
    expect(
      component.fundingData().datasets[0].label,
    ).toBe('Funded (%)');
  });
});