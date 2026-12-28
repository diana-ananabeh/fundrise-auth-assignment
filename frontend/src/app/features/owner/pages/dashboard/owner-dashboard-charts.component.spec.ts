import { ThemeService } from '../../../../core/theme/theme.service';
import { Directive, input } from '@angular/core';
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
  beforeEach,
  describe,
  expect,
  it,
} from 'vitest';

import {
  DASHBOARD_CHART_COLORS,
  DASHBOARD_CHART_OPTIONS,
} from '../../../../shared/charts/dashboard-chart.config';

import { OwnerDashboardChartsComponent } from './owner-dashboard-charts.component';

// Replace canvas rendering during unit tests.
@Directive({
  selector: 'canvas[baseChart]',
  standalone: true,
})
class ChartStubDirective {
  readonly type = input<string>();
  readonly data = input<ChartData<'line' | 'bar'>>();
  readonly options = input<ChartOptions<'line' | 'bar'>>();
}

describe('OwnerDashboardChartsComponent', () => {
  let fixture: ComponentFixture<OwnerDashboardChartsComponent>;
  let component: OwnerDashboardChartsComponent;

  const dailyFunding = [
    {
      date: '2026-12-16',
      amountRaised: 250.75,
    },
    {
      date: '2026-12-14',
      amountRaised: 100,
    },
    {
      date: '2026-12-15',
      amountRaised: 0,
    },
  ];

  const rewardTiers = [
    {
      rewardTierId: 1,
      title: 'Supporter',
      pledgesCount: 10,
    },
    {
      rewardTierId: 2,
      title: 'Premium Supporter',
      pledgesCount: 0,
    },
  ];

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [OwnerDashboardChartsComponent],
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

    fixture = TestBed.createComponent(
      OwnerDashboardChartsComponent,
    );

    component = fixture.componentInstance;

    fixture.componentRef.setInput(
      'dailyFunding',
      dailyFunding,
    );

    fixture.componentRef.setInput(
      'rewardTierPledges',
      rewardTiers,
    );

    fixture.detectChanges();
  });

  it('should display both charts for nonempty datasets', () => {
    expect(
      fixture.nativeElement.querySelector(
        '[data-testid="daily-funding-chart"]',
      ),
    ).not.toBeNull();

    expect(
      fixture.nativeElement.querySelector(
        '[data-testid="reward-tier-chart"]',
      ),
    ).not.toBeNull();
  });

  it('should sort daily funding chronologically and preserve amounts', () => {
    expect(component.dailyChartData().labels).toEqual([
      '2026-12-14',
      '2026-12-15',
      '2026-12-16',
    ]);

    expect(
      component.dailyChartData().datasets[0].data,
    ).toEqual([100, 0, 250.75]);

    // Original API data must not be modified.
    expect(dailyFunding[0].date).toBe('2026-12-16');
  });

  it('should preserve reward-tier labels and zero pledge counts', () => {
    expect(component.tierChartData().labels).toEqual([
      'Supporter',
      'Premium Supporter',
    ]);

    expect(
      component.tierChartData().datasets[0].data,
    ).toEqual([10, 0]);
  });

  it('should update both charts when campaign data changes', () => {
    fixture.componentRef.setInput('dailyFunding', [
      {
        date: '2026-12-17',
        amountRaised: 500,
      },
    ]);

    fixture.componentRef.setInput('rewardTierPledges', [
      {
        rewardTierId: 3,
        title: 'Gold',
        pledgesCount: 7,
      },
    ]);

    fixture.detectChanges();

    expect(component.dailyChartData().labels).toEqual([
      '2026-12-17',
    ]);

    expect(
      component.dailyChartData().datasets[0].data,
    ).toEqual([500]);

    expect(component.tierChartData().labels).toEqual([
      'Gold',
    ]);

    expect(
      component.tierChartData().datasets[0].data,
    ).toEqual([7]);
  });

  it('should show an empty funding state without rendering a line chart', () => {
    fixture.componentRef.setInput('dailyFunding', []);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain(
      'No funding activity',
    );

    expect(
      fixture.nativeElement.querySelector(
        '[data-testid="daily-funding-chart"]',
      ),
    ).toBeNull();

    expect(
      fixture.nativeElement.querySelector(
        '[data-testid="reward-tier-chart"]',
      ),
    ).not.toBeNull();
  });

  it('should show an empty state when no reward tiers exist', () => {
    fixture.componentRef.setInput('rewardTierPledges', []);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain(
      'No reward-tier statistics',
    );

    expect(
      fixture.nativeElement.querySelector(
        '[data-testid="reward-tier-chart"]',
      ),
    ).toBeNull();
  });

  it('should retain the bar chart when all tier counts are zero', () => {
    fixture.componentRef.setInput(
      'rewardTierPledges',
      rewardTiers.map((tier) => ({
        ...tier,
        pledgesCount: 0,
      })),
    );

    fixture.detectChanges();

    expect(component.allTierCountsZero()).toBe(true);

    expect(
      component.tierChartData().datasets[0].data,
    ).toEqual([0, 0]);

    expect(fixture.nativeElement.textContent).toContain(
      'All reward tiers have zero pledges.',
    );

    expect(
      fixture.nativeElement.querySelector(
        '[data-testid="reward-tier-chart"]',
      ),
    ).not.toBeNull();
  });

  it('should provide accessible data tables for both charts', () => {
    const details =
      fixture.nativeElement.querySelectorAll('details');

    expect(details.length).toBe(2);

    expect(details[0].textContent).toContain('$250.75');

    expect(details[1].textContent).toContain(
      'Premium Supporter',
    );

    expect(
      details[1].querySelectorAll('tbody tr').length,
    ).toBe(2);
  });

  it('should use the shared dashboard chart configuration', () => {
    expect(component.dailyChartOptions).toMatchObject(
      DASHBOARD_CHART_OPTIONS,
    );

    expect(component.tierChartOptions).toMatchObject(
      DASHBOARD_CHART_OPTIONS,
    );

    expect(
      component.dailyChartData().datasets[0].borderColor,
    ).toBe(DASHBOARD_CHART_COLORS.primary);

    expect(
      component.tierChartData().datasets[0].backgroundColor,
    ).toBe(DASHBOARD_CHART_COLORS.success);

    expect(component.tierChartOptions.indexAxis).toBe('y');
  });

  it('should display a line chart for a single funding day', () => {
    fixture.componentRef.setInput('dailyFunding', [
      {
        date: '2026-12-18',
        amountRaised: 125.5,
      },
    ]);

    fixture.detectChanges();

    expect(component.dailyChartData().labels).toEqual([
      '2026-12-18',
    ]);

    expect(
      component.dailyChartData().datasets[0].data,
    ).toEqual([125.5]);

    expect(
      fixture.nativeElement.querySelector(
        '[data-testid="daily-funding-chart"]',
      ),
    ).not.toBeNull();

    expect(fixture.nativeElement.textContent).toContain(
      '$125.50',
    );

    expect(fixture.nativeElement.textContent).not.toContain(
      'No funding activity',
    );
  });

  it('should preserve daily funding points when all amounts are zero', () => {
    fixture.componentRef.setInput('dailyFunding', [
      {
        date: '2026-12-17',
        amountRaised: 0,
      },
      {
        date: '2026-12-18',
        amountRaised: 0,
      },
    ]);

    fixture.detectChanges();

    expect(component.dailyChartData().labels).toEqual([
      '2026-12-17',
      '2026-12-18',
    ]);

    expect(
      component.dailyChartData().datasets[0].data,
    ).toEqual([0, 0]);

    expect(
      fixture.nativeElement.querySelector(
        '[data-testid="daily-funding-chart"]',
      ),
    ).not.toBeNull();

    expect(fixture.nativeElement.textContent).not.toContain(
      'No funding activity',
    );
  });

  it('should display both empty states when both datasets are empty', () => {
    fixture.componentRef.setInput('dailyFunding', []);
    fixture.componentRef.setInput('rewardTierPledges', []);

    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain(
      'No funding activity',
    );

    expect(fixture.nativeElement.textContent).toContain(
      'No reward-tier statistics',
    );

    expect(
      fixture.nativeElement.querySelectorAll('canvas').length,
    ).toBe(0);

    expect(
      fixture.nativeElement.querySelectorAll('details').length,
    ).toBe(0);

    expect(component.allTierCountsZero()).toBe(false);
  });

  it('should preserve long reward-tier names and large pledge counts', () => {
    const longTitle =
      'Premium Community Development Supporter';

    fixture.componentRef.setInput('rewardTierPledges', [
      {
        rewardTierId: 10,
        title: longTitle,
        pledgesCount: 1500,
      },
    ]);

    fixture.detectChanges();

    expect(component.tierChartData().labels).toEqual([
      longTitle,
    ]);

    expect(
      component.tierChartData().datasets[0].data,
    ).toEqual([1500]);

    expect(
      fixture.nativeElement.querySelector(
        '[data-testid="reward-tier-chart"]',
      ),
    ).not.toBeNull();

    const details =
      fixture.nativeElement.querySelectorAll('details');

    expect(details[1].textContent).toContain(longTitle);
    expect(details[1].textContent).toContain('1500');
  });

  it('recolors mounted charts on a theme toggle without changing their values', () => {
    const theme = TestBed.inject(ThemeService);
    const initialTheme = theme.theme();

    theme.theme.set('light');

    const values0 = [
      ...component.dailyChartData().datasets[0].data,
    ];

    const values1 = [
      ...component.tierChartData().datasets[0].data,
    ];

    theme.theme.set('dark');
    fixture.detectChanges();

    expect(
      component.dailyChartData().datasets[0].backgroundColor,
    ).toBe('#f9b17a');

    expect(
      component.dailyChartData().datasets[0].data,
    ).toEqual(values0);

    expect(
      component.tierChartData().datasets[0].backgroundColor,
    ).toBe('#f9b17a');

    expect(
      component.tierChartData().datasets[0].data,
    ).toEqual(values1);

    theme.theme.set('light');
    fixture.detectChanges();

    expect(
      component.dailyChartData().datasets[0].backgroundColor,
    ).toBe('#676f9d');

    expect(
      component.tierChartData().datasets[0].backgroundColor,
    ).toBe('#676f9d');

    theme.theme.set(initialTheme);
  });
});