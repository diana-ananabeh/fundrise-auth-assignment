import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';

import { environment } from '../../../../environments/environment';
import type { PublicStatsResponse } from '../../../core/models/public-stats.models';
import { PublicStatsService } from './public-stats.service';

describe('PublicStatsService', () => {
  let service: PublicStatsService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });

    service = TestBed.inject(PublicStatsService);
    http = TestBed.inject(HttpTestingController);
  });

  it('GETs /stats/public and maps the response body', () => {
    const body: PublicStatsResponse = {
      publicCampaigns: 12,
      liveCampaigns: 4,
      successfulCampaigns: 6,
      totalRaised: 12500.5,
      totalBackers: 89,
      averageFundedPercent: 67.3,
    };

    let result: PublicStatsResponse | undefined;
    service.getPublicStats().subscribe((r) => (result = r));

    const req = http.expectOne(`${environment.apiUrl}/stats/public`);
    expect(req.request.method).toBe('GET');
    req.flush(body);

    expect(result).toEqual(body);
  });
});
