import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { environment } from '../../../../../environments/environment';
import type { AdminDashboardKpiResponse } from '../../../../core/models/dashboard.models';
import { AdminDashboardComponent } from './admin-dashboard.component';
import { AdminDashboardChartsComponent } from './admin-dashboard-charts.component';

@Component({
  selector: 'app-admin-dashboard-charts',
  standalone: true,
  template: '',
})
class DashboardChartsStubComponent {}

describe('AdminDashboardComponent', () => {
  let fixture: ComponentFixture<AdminDashboardComponent>;
  let component: AdminDashboardComponent;
  let httpMock: HttpTestingController;

  const apiUrl =
    `${environment.apiUrl}/admin/dashboard/kpis`;

  const kpis: AdminDashboardKpiResponse = {
    liveCampaigns: 12,
    raisedThisMonth: 1250.75,
    successRate: 66.67,
    backersThisMonth: 8,
  };

  function valueFor(id: string): string {
    return fixture.nativeElement
      .querySelector(`[data-testid="${id}"]`)
      ?.textContent.trim();
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminDashboardComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    })
      .overrideComponent(AdminDashboardComponent, {
        remove: {
          imports: [AdminDashboardChartsComponent],
        },
        add: {
          imports: [DashboardChartsStubComponent],
        },
      })
      .compileComponents();

    fixture = TestBed.createComponent(AdminDashboardComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);

    fixture.detectChanges();
  });

  afterEach(() => httpMock.verify());

  it('should request KPIs and display a loading state without fake values', () => {
    const req = httpMock.expectOne(apiUrl);

    expect(req.request.method).toBe('GET');
    expect(component.kpisLoading()).toBe(true);

    expect(fixture.nativeElement.textContent).toContain(
      'Loading platform statistics',
    );

    expect(
      fixture.nativeElement.querySelectorAll('.kpi-card').length,
    ).toBe(0);

    req.flush(kpis);
  });

  it('should display all four KPI values with USD and correct percentage formatting', () => {
    httpMock.expectOne(apiUrl).flush(kpis);

    fixture.detectChanges();

    expect(component.kpisLoading()).toBe(false);

    expect(
      fixture.nativeElement.querySelectorAll('.kpi-card').length,
    ).toBe(4);

    expect(valueFor('live-campaigns')).toBe('12');
    expect(valueFor('raised-this-month')).toBe('$1,250.75');
    expect(valueFor('success-rate')).toBe('66.67%');
    expect(valueFor('backers-this-month')).toBe('8');
  });

  it('should render the KPI cards inside the scoped Modernize theme', () => {
    httpMock.expectOne(apiUrl).flush(kpis);

    fixture.detectChanges();

    const dashboard = fixture.nativeElement.querySelector(
      '.modernize-dashboard',
    );

    expect(dashboard).not.toBeNull();

    expect(
      dashboard.querySelectorAll('.card.modernize-card.kpi-card').length,
    ).toBe(4);

    expect(
      dashboard.querySelectorAll('.round-48.rounded-circle').length,
    ).toBe(4);
  });

  it('should include the charts inside the Modernize dashboard', () => {
    httpMock.expectOne(apiUrl).flush(kpis);

    fixture.detectChanges();

    expect(
      fixture.nativeElement.querySelector(
        '.modernize-dashboard app-admin-dashboard-charts',
      ),
    ).not.toBeNull();
  });

  it('should display valid zero values without an empty or error state', () => {
    httpMock.expectOne(apiUrl).flush({
      liveCampaigns: 0,
      raisedThisMonth: 0,
      successRate: 0,
      backersThisMonth: 0,
    });

    fixture.detectChanges();

    expect(valueFor('live-campaigns')).toBe('0');
    expect(valueFor('raised-this-month')).toBe('$0.00');
    expect(valueFor('success-rate')).toBe('0%');
    expect(valueFor('backers-this-month')).toBe('0');

    expect(component.kpisError()).toBeNull();

    expect(
      fixture.nativeElement.querySelector('app-state-message'),
    ).toBeNull();
  });

  it('should display a request error and retry successfully', () => {
    httpMock.expectOne(apiUrl).flush(
      {
        detail: 'Dashboard statistics could not be loaded.',
      },
      {
        status: 500,
        statusText: 'Server Error',
      },
    );

    fixture.detectChanges();

    expect(component.kpisLoading()).toBe(false);

    expect(fixture.nativeElement.textContent).toContain(
      'Dashboard statistics could not be loaded.',
    );

    expect(
      fixture.nativeElement.querySelectorAll('.kpi-card').length,
    ).toBe(0);

    const retry = fixture.nativeElement.querySelector(
      'app-state-message button',
    ) as HTMLButtonElement;

    retry.click();

    fixture.detectChanges();

    expect(component.kpisError()).toBeNull();
    expect(component.kpisLoading()).toBe(true);

    httpMock.expectOne(apiUrl).flush(kpis);

    fixture.detectChanges();

    expect(component.kpisLoading()).toBe(false);
    expect(valueFor('success-rate')).toBe('66.67%');
  });

  it('should provide retry feedback if the API returns no KPI object', () => {
    httpMock.expectOne(apiUrl).flush(null, {
      status: 204,
      statusText: 'No Content',
    });

    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain(
      'Platform statistics are unavailable',
    );

    expect(
      fixture.nativeElement.querySelector('app-state-message button'),
    ).not.toBeNull();
  });

  it('should prevent duplicate KPI requests while loading', () => {
    component.loadKpis();
    component.loadKpis();

    httpMock.expectOne(apiUrl).flush(kpis);

    expect(component.kpis()).toEqual(kpis);
  });

  it('should cancel an outstanding KPI request when destroyed', () => {
    const req = httpMock.expectOne(apiUrl);

    fixture.destroy();

    expect(req.cancelled).toBe(true);
  });
});