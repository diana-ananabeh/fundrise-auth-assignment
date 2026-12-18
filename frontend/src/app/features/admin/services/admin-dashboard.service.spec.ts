
import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import type { Observable } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { environment } from '../../../../environments/environment';
import { SKIP_ERROR_TOAST } from '../../../core/http/context-tokens';
import type {
  AdminDashboardKpiResponse,
  CampaignFundingItem,
  RaisedPerMonthItem,
} from '../../../core/models/dashboard.models';
import { AdminDashboardService } from './admin-dashboard.service';

describe('AdminDashboardService', () => {
  let service: AdminDashboardService;
  let httpMock: HttpTestingController;

  const apiUrl = `${environment.apiUrl}/admin/dashboard`;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });

    service = TestBed.inject(AdminDashboardService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('should request KPIs and preserve the backend values', () => {
    const expected: AdminDashboardKpiResponse = {
      liveCampaigns: 12,
      raisedThisMonth: 1250.75,
      successRate: 66.67,
      backersThisMonth: 8,
    };

    let result: AdminDashboardKpiResponse | undefined;

    service.getKpis().subscribe((response) => (result = response));

    const req = httpMock.expectOne(`${apiUrl}/kpis`);
    expect(req.request.method).toBe('GET');
    expect(req.request.context.get(SKIP_ERROR_TOAST)).toBe(true);

    req.flush(expected);

    expect(result).toEqual(expected);
  });

  it('should preserve zero KPI values', () => {
    const expected: AdminDashboardKpiResponse = {
      liveCampaigns: 0,
      raisedThisMonth: 0,
      successRate: 0,
      backersThisMonth: 0,
    };

    let result: AdminDashboardKpiResponse | undefined;

    service.getKpis().subscribe((response) => (result = response));
    httpMock.expectOne(`${apiUrl}/kpis`).flush(expected);

    expect(result).toEqual(expected);
  });

  it('should request monthly amounts and preserve six chronological months', () => {
    const expected: RaisedPerMonthItem[] = [
      { month: '2026-07', amountRaised: 100 },
      { month: '2026-08', amountRaised: 0 },
      { month: '2026-09', amountRaised: 250.5 },
      { month: '2026-10', amountRaised: 500 },
      { month: '2026-11', amountRaised: 0 },
      { month: '2026-12', amountRaised: 1250.75 },
    ];

    let result: RaisedPerMonthItem[] | undefined;

    service.getRaisedPerMonth().subscribe((response) => (result = response));

    const req = httpMock.expectOne(`${apiUrl}/raised-per-month`);
    expect(req.request.method).toBe('GET');
    expect(req.request.context.get(SKIP_ERROR_TOAST)).toBe(true);

    req.flush(expected);

    expect(result).toEqual(expected);
  });

  it('should request campaign funding and preserve percentages above 100', () => {
    const expected: CampaignFundingItem[] = [
      {
        campaignId: 5,
        title: 'Education Campaign',
        goal: 1000,
        raisedAmount: 1255,
        percentFunded: 125.5,
        endDate: '2026-12-20T00:00:00Z',
      },
      {
        campaignId: 9,
        title: 'Community Campaign',
        goal: 2000,
        raisedAmount: 500,
        percentFunded: 25,
        endDate: '2026-12-25T00:00:00Z',
      },
    ];

    let result: CampaignFundingItem[] | undefined;

    service.getCampaignFunding().subscribe((response) => (result = response));

    const req = httpMock.expectOne(`${apiUrl}/campaigns-funding`);
    expect(req.request.method).toBe('GET');
    expect(req.request.context.get(SKIP_ERROR_TOAST)).toBe(true);

    req.flush(expected);

    expect(result).toEqual(expected);
  });

  it('should return an empty monthly dataset unchanged', () => {
    let result: RaisedPerMonthItem[] | undefined;

    service.getRaisedPerMonth().subscribe((response) => (result = response));
    httpMock.expectOne(`${apiUrl}/raised-per-month`).flush([]);

    expect(result).toEqual([]);
  });

  it('should return an empty campaign dataset unchanged', () => {
    let result: CampaignFundingItem[] | undefined;

    service.getCampaignFunding().subscribe((response) => (result = response));
    httpMock.expectOne(`${apiUrl}/campaigns-funding`).flush([]);

    expect(result).toEqual([]);
  });

  const errorCases = [
    { method: 'getKpis', endpoint: 'kpis', status: 401, statusText: 'Unauthorized' },
    {
      method: 'getRaisedPerMonth',
      endpoint: 'raised-per-month',
      status: 403,
      statusText: 'Forbidden',
    },
    {
      method: 'getCampaignFunding',
      endpoint: 'campaigns-funding',
      status: 500,
      statusText: 'Server Error',
    },
  ] as const;

  it.each(errorCases)(
    'should propagate $status errors from $endpoint',
    ({ method, endpoint, status, statusText }) => {
      let error: HttpErrorResponse | undefined;

      const request$: Observable<unknown> = service[method]();

      request$.subscribe({
        next: () => {
          throw new Error('Expected the request to fail.');
        },
        error: (response: HttpErrorResponse) => (error = response),
      });

      httpMock
        .expectOne(`${apiUrl}/${endpoint}`)
        .flush({ detail: statusText }, { status, statusText });

      expect(error?.status).toBe(status);
      expect(error?.error).toEqual({ detail: statusText });
    },
  );
});
