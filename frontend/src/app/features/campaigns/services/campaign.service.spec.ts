import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';

import { environment } from '../../../../environments/environment';
import { SKIP_ERROR_TOAST } from '../../../core/http/context-tokens';
import { CampaignService } from './campaign.service';

describe('CampaignService.getDetails', () => {
  let service: CampaignService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });

    service = TestBed.inject(CampaignService);
    http = TestBed.inject(HttpTestingController);
  });

  it('GETs /campaigns/{id}/details and keeps the global error toast by default', () => {
    service.getDetails(42).subscribe();

    const req = http.expectOne(`${environment.apiUrl}/campaigns/42/details`);

    expect(req.request.method).toBe('GET');
    expect(req.request.context.get(SKIP_ERROR_TOAST)).toBe(false);
    req.flush({});
  });

  it('can opt out of the global error toast for inline error display', () => {
    service.getDetails(42, { skipErrorToast: true }).subscribe();

    const req = http.expectOne(`${environment.apiUrl}/campaigns/42/details`);

    expect(req.request.context.get(SKIP_ERROR_TOAST)).toBe(true);
    req.flush({});
  });
});
