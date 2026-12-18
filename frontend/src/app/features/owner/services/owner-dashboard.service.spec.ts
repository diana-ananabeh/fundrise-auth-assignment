import {
  HttpErrorResponse,
  provideHttpClient,
} from '@angular/common/http';

import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';

import { TestBed } from '@angular/core/testing';
import type { Observable } from 'rxjs';

import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
} from 'vitest';

import { environment } from '../../../../environments/environment';
import { SKIP_ERROR_TOAST } from '../../../core/http/context-tokens';

import type {
  OwnerRaisedPerDayResponse,
  OwnerPledgesPerTierResponse,
} from '../../../core/models/dashboard.models';

import { OwnerDashboardService } from './owner-dashboard.service';

describe('OwnerDashboardService', () => {
  let service: OwnerDashboardService;
  let httpMock: HttpTestingController;

  const apiUrl = `${environment.apiUrl}/owner/dashboard`;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });

    service = TestBed.inject(OwnerDashboardService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('should request daily funding and preserve campaign data', () => {
    const expected: OwnerRaisedPerDayResponse[] = [
      {
        campaignId: 1,
        campaignTitle: 'Education Campaign',
        days: [
          {
            date: '2026-12-15',
            amountRaised: 120.5,
          },
          {
            date: '2026-12-16',
            amountRaised: 250,
          },
        ],
      },
      {
        campaignId: 2,
        campaignTitle: 'Community Campaign',
        days: [
          {
            date: '2026-12-17',
            amountRaised: 75,
          },
        ],
      },
    ];

    let result: OwnerRaisedPerDayResponse[] | undefined;

    service.getRaisedPerDay().subscribe((response) => {
      result = response;
    });

    const req = httpMock.expectOne(
      `${apiUrl}/raised-per-day`
    );

    expect(req.request.method).toBe('GET');
    expect(req.request.params.keys()).toEqual([]);
    expect(req.request.context.get(SKIP_ERROR_TOAST))
      .toBe(true);

    req.flush(expected);

    expect(result).toEqual(expected);
  });

  it('should request reward-tier statistics and preserve zero counts', () => {
    const expected: OwnerPledgesPerTierResponse[] = [
      {
        campaignId: 1,
        campaignTitle: 'Education Campaign',
        tiers: [
          {
            rewardTierId: 10,
            title: 'Gold',
            pledgesCount: 5,
          },
          {
            rewardTierId: 11,
            title: 'Silver',
            pledgesCount: 0,
          },
        ],
      },
    ];

    let result: OwnerPledgesPerTierResponse[] | undefined;

    service.getPledgesPerTier().subscribe((response) => {
      result = response;
    });

    const req = httpMock.expectOne(
      `${apiUrl}/pledges-per-tier`
    );

    expect(req.request.method).toBe('GET');
    expect(req.request.params.keys()).toEqual([]);
    expect(req.request.context.get(SKIP_ERROR_TOAST))
      .toBe(true);

    req.flush(expected);

    expect(result).toEqual(expected);
  });

  it('should preserve an empty daily funding response', () => {
    let result: OwnerRaisedPerDayResponse[] | undefined;

    service.getRaisedPerDay().subscribe((response) => {
      result = response;
    });

    httpMock
      .expectOne(`${apiUrl}/raised-per-day`)
      .flush([]);

    expect(result).toEqual([]);
  });

  it('should preserve an empty reward-tier response', () => {
    let result: OwnerPledgesPerTierResponse[] | undefined;

    service.getPledgesPerTier().subscribe((response) => {
      result = response;
    });

    httpMock
      .expectOne(`${apiUrl}/pledges-per-tier`)
      .flush([]);

    expect(result).toEqual([]);
  });

  it('should preserve campaigns without daily funding', () => {
    const expected: OwnerRaisedPerDayResponse[] = [
      {
        campaignId: 3,
        campaignTitle: 'New Campaign',
        days: [],
      },
    ];

    let result: OwnerRaisedPerDayResponse[] | undefined;

    service.getRaisedPerDay().subscribe((response) => {
      result = response;
    });

    httpMock
      .expectOne(`${apiUrl}/raised-per-day`)
      .flush(expected);

    expect(result).toEqual(expected);
  });

  it('should preserve campaigns without reward tiers', () => {
    const expected: OwnerPledgesPerTierResponse[] = [
      {
        campaignId: 3,
        campaignTitle: 'New Campaign',
        tiers: [],
      },
    ];

    let result: OwnerPledgesPerTierResponse[] | undefined;

    service.getPledgesPerTier().subscribe((response) => {
      result = response;
    });

    httpMock
      .expectOne(`${apiUrl}/pledges-per-tier`)
      .flush(expected);

    expect(result).toEqual(expected);
  });

  const errorCases = [
    {
      status: 401,
      statusText: 'Unauthorized',
    },
    {
      status: 403,
      statusText: 'Forbidden',
    },
    {
      status: 500,
      statusText: 'Internal Server Error',
    },
  ];

  const endpoints = [
    {
      method: 'getRaisedPerDay',
      endpoint: 'raised-per-day',
    },
    {
      method: 'getPledgesPerTier',
      endpoint: 'pledges-per-tier',
    },
  ] as const;

  for (const { method, endpoint } of endpoints) {
    it.each(errorCases)(
      `should propagate $status errors from ${endpoint}`,
      ({ status, statusText }) => {
        let error: HttpErrorResponse | undefined;

        const request$: Observable<unknown> =
          service[method]();

        request$.subscribe({
          next: () => {
            throw new Error('Expected request to fail.');
          },
          error: (response: HttpErrorResponse) => {
            error = response;
          },
        });

        httpMock.expectOne(`${apiUrl}/${endpoint}`).flush(
          { detail: statusText },
          { status, statusText }
        );

        expect(error?.status).toBe(status);

        expect(error?.error).toEqual({
          detail: statusText,
        });
      }
    );
  }
});