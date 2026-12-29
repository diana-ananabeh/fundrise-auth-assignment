import { ThemeService } from '../../../../core/theme/theme.service';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { Directive, input } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import type { ChartData, ChartOptions } from 'chart.js';
import { BaseChartDirective } from 'ng2-charts';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { environment } from '../../../../../environments/environment';
import { AdminDashboardChartsComponent } from './admin-dashboard-charts.component';

// Test Angular bindings and API behavior without a canvas renderer.
@Directive({
  selector: 'canvas[baseChart]',
  standalone: true,
})
class ChartStubDirective {
  readonly type = input<string>();
  readonly data = input<ChartData<'bar'>>();
  readonly options = input<ChartOptions<'bar'>>();
}

describe('AdminDashboardChartsComponent', () => {
  let fixture: ComponentFixture<AdminDashboardChartsComponent>;
  let component: AdminDashboardChartsComponent;
  let http: HttpTestingController;

  const monthlyUrl =
    `${environment.apiUrl}/admin/dashboard/raised-per-month`;

  const fundingUrl =
    `${environment.apiUrl}/admin/dashboard/campaigns-funding`;

  const monthly = [
    { month: '2026-07', amountRaised: 0 },
    { month: '2026-08', amountRaised: 10 },
    { month: '2026-09', amountRaised: 0 },
    { month: '2026-10', amountRaised: 120.5 },
    { month: '2026-11', amountRaised: 200 },
    { month: '2026-12', amountRaised: 0 },
  ];

  const funding = [
    {
      campaignId: 1,
      title: 'Community garden',
      goal: 100,
      raisedAmount: 125,
      percentFunded: 125,
      endDate: '2026-12-30T00:00:00Z',
    },
    {
      campaignId: 2,
      title: 'New library',
      goal: 200,
      raisedAmount: 0,
      percentFunded: 0,
      endDate: '2027-01-15T00:00:00Z',
    },
  ];

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminDashboardChartsComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    })
      .overrideComponent(AdminDashboardChartsComponent, {
        remove: { imports: [BaseChartDirective] },
        add: { imports: [ChartStubDirective] },
      })
      .compileComponents();

    fixture = TestBed.createComponent(AdminDashboardChartsComponent);
    component = fixture.componentInstance;
    http = TestBed.inject(HttpTestingController);

    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  function flushBoth(): void {
    http.expectOne(monthlyUrl).flush(monthly);
    http.expectOne(fundingUrl).flush(funding);

    fixture.detectChanges();
  }

  it('should request both endpoints and show independent loading states', () => {
    expect(component.monthly().loading).toBe(true);
    expect(component.funding().loading).toBe(true);

    expect(
      fixture.nativeElement.querySelectorAll('canvas').length,
    ).toBe(0);

    const monthlyRequest = http.expectOne(monthlyUrl);
    const fundingRequest = http.expectOne(fundingUrl);

    expect(monthlyRequest.request.method).toBe('GET');
    expect(fundingRequest.request.method).toBe('GET');

    monthlyRequest.flush(monthly);
    fundingRequest.flush(funding);
  });

  it('should map six chronological months with exact amounts and zeros', () => {
    flushBoth();

    expect(component.monthlyData().labels).toEqual(
      monthly.map((item) => item.month),
    );

    expect(component.monthlyData().datasets[0].data).toEqual([
      0, 10, 0, 120.5, 200, 0,
    ]);

    expect(
      fixture.nativeElement.querySelector(
        '[data-testid="monthly-chart"]',
      ),
    ).not.toBeNull();
  });

  it('should preserve campaign titles, zero values and percentages over 100', () => {
    flushBoth();

    expect(component.fundingData().labels).toEqual([
      'Community garden',
      'New library',
    ]);

    expect(
      component.fundingData().datasets[0].data,
    ).toEqual([125, 0]);

    expect(component.fundingOptions.indexAxis).toBe('y');

    expect(
      fixture.nativeElement.querySelector(
        '[data-testid="funding-chart"]',
      ),
    ).not.toBeNull();

    expect(
      fixture.nativeElement.textContent,
    ).toContain('125%');
  });

  it('should render nonempty all-zero data as charts', () => {
    http.expectOne(monthlyUrl).flush(
      monthly.map((item) => ({
        ...item,
        amountRaised: 0,
      })),
    );

    http.expectOne(fundingUrl).flush(funding.slice(1));

    fixture.detectChanges();

    expect(
      fixture.nativeElement.querySelectorAll('canvas').length,
    ).toBe(2);

    expect(
      component.monthlyData().datasets[0].data,
    ).toEqual([0, 0, 0, 0, 0, 0]);
  });

  it('should show empty states instead of charts for empty datasets', () => {
    http.expectOne(monthlyUrl).flush([]);
    http.expectOne(fundingUrl).flush([]);

    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain(
      'No monthly funding data',
    );

    expect(fixture.nativeElement.textContent).toContain(
      'No live campaign funding data',
    );

    expect(
      fixture.nativeElement.querySelectorAll('canvas').length,
    ).toBe(0);
  });

  it('should retry monthly errors independently of successful funding', () => {
    http.expectOne(monthlyUrl).flush(
      { detail: 'Monthly request failed' },
      {
        status: 500,
        statusText: 'Server Error',
      },
    );

    http.expectOne(fundingUrl).flush(funding);

    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain(
      'Monthly request failed',
    );

    expect(
      fixture.nativeElement.querySelector(
        '[data-testid="funding-chart"]',
      ),
    ).not.toBeNull();

    const retry = fixture.nativeElement.querySelector(
      'app-state-message button',
    ) as HTMLButtonElement;

    retry.click();

    http.expectOne(monthlyUrl).flush(monthly);
    http.expectNone(fundingUrl);

    fixture.detectChanges();

    expect(
      fixture.nativeElement.querySelectorAll('canvas').length,
    ).toBe(2);
  });

  it('should retry campaign errors independently of successful monthly data', () => {
    http.expectOne(monthlyUrl).flush(monthly);

    http.expectOne(fundingUrl).flush(
      { detail: 'Campaign request failed' },
      {
        status: 500,
        statusText: 'Server Error',
      },
    );

    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain(
      'Campaign request failed',
    );

    expect(
      fixture.nativeElement.querySelector(
        '[data-testid="monthly-chart"]',
      ),
    ).not.toBeNull();

    const retry = fixture.nativeElement.querySelector(
      'app-state-message button',
    ) as HTMLButtonElement;

    retry.click();

    http.expectOne(fundingUrl).flush(funding);
    http.expectNone(monthlyUrl);

    fixture.detectChanges();

    expect(
      fixture.nativeElement.querySelectorAll('canvas').length,
    ).toBe(2);
  });

  it('should prevent duplicate requests while loading', () => {
    component.loadMonthly();
    component.loadFunding();

    flushBoth();
  });

  it('should cancel both pending requests on destruction', () => {
    const monthlyRequest = http.expectOne(monthlyUrl);
    const fundingRequest = http.expectOne(fundingUrl);

    fixture.destroy();

    expect(monthlyRequest.cancelled).toBe(true);
    expect(fundingRequest.cancelled).toBe(true);
  });

  it('recolors mounted charts on a theme toggle without changing their values', () => {
    flushBoth();

    const theme = TestBed.inject(ThemeService);
    const initialTheme = theme.theme();

    theme.theme.set('light');

    const values0 = [...component.monthlyData().datasets[0].data];
    const values1 = [...component.fundingData().datasets[0].data];

    theme.theme.set('dark');
    fixture.detectChanges();

    expect(
      component.monthlyData().datasets[0].backgroundColor,
    ).toBe('#f9b17a');

    expect(
      component.monthlyData().datasets[0].data,
    ).toEqual(values0);

    expect(
      component.fundingData().datasets[0].backgroundColor,
    ).toBe('#f9b17a');

    expect(
      component.fundingData().datasets[0].data,
    ).toEqual(values1);

    theme.theme.set('light');
    fixture.detectChanges();

    expect(
      component.monthlyData().datasets[0].backgroundColor,
    ).toBe('#676f9d');

    expect(
      component.fundingData().datasets[0].backgroundColor,
    ).toBe('#676f9d');

    theme.theme.set(initialTheme);
  });
});