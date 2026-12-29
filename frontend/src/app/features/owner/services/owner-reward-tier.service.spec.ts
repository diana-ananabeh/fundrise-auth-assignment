import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';

import { environment } from '../../../../environments/environment';
import { SKIP_ERROR_TOAST } from '../../../core/http/context-tokens';
import { OwnerRewardTierService } from './owner-reward-tier.service';

describe('OwnerRewardTierService', () => {
  let service: OwnerRewardTierService;
  let http: HttpTestingController;
  const base = `${environment.apiUrl}/campaigns`;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });

    service = TestBed.inject(OwnerRewardTierService);
    http = TestBed.inject(HttpTestingController);
  });

  it('POSTs a new tier to /campaigns/{campaignId}/reward-tiers', () => {
    service
      .create(42, { title: 'Gold', description: 'Shiny', minAmount: '25', limit: 10 })
      .subscribe();

    const req = http.expectOne(`${base}/42/reward-tiers`);

    expect(req.request.method).toBe('POST');
    expect(JSON.parse(req.request.body as string)).toEqual({
      title: 'Gold',
      description: 'Shiny',
      minAmount: 25,
      limit: 10,
    });
    expect(req.request.context.get(SKIP_ERROR_TOAST)).toBe(true);
    req.flush({ id: 1 });
  });

  it('sends a null limit for an unlimited tier', () => {
    service
      .create(42, { title: 'Free', description: '', minAmount: '1.50', limit: null })
      .subscribe();

    const req = http.expectOne(`${base}/42/reward-tiers`);

    expect(JSON.parse(req.request.body as string).limit).toBeNull();
    expect(req.request.body).toContain('"minAmount":1.50');
    req.flush({ id: 1 });
  });

  it('PUTs an edited tier to /campaigns/{campaignId}/reward-tiers/{id}', () => {
    service
      .update(42, 7, { title: 'Silver', description: 'd', minAmount: '10', limit: null })
      .subscribe();

    const req = http.expectOne(`${base}/42/reward-tiers/7`);

    expect(req.request.method).toBe('PUT');
    expect(req.request.context.get(SKIP_ERROR_TOAST)).toBe(true);
    req.flush({ id: 7 });
  });

  it('DELETEs /campaigns/{campaignId}/reward-tiers/{id}', () => {
    service.delete(42, 7).subscribe();

    const req = http.expectOne(`${base}/42/reward-tiers/7`);

    expect(req.request.method).toBe('DELETE');
    expect(req.request.context.get(SKIP_ERROR_TOAST)).toBe(true);
    req.flush(null, { status: 204, statusText: 'No Content' });
  });

  it('keeps a 16-digit minAmount exact instead of rounding it as a JS number', () => {
    service
      .create(42, {
        title: 'Big',
        description: '',
        minAmount: '1234567890123456.78',
        limit: null,
      })
      .subscribe();

    const req = http.expectOne(`${base}/42/reward-tiers`);

    expect(req.request.body).toContain('"minAmount":1234567890123456.78');
    req.flush({ id: 1 });
  });

  it('normalizes leading zeros without changing the amount', () => {
    service
      .create(42, { title: 'T', description: '', minAmount: '0007.5', limit: null })
      .subscribe();

    const req = http.expectOne(`${base}/42/reward-tiers`);

    expect(req.request.body).toContain('"minAmount":7.5');
    req.flush({ id: 1 });
  });

  it.each(['abc', '1e3', '-5', '10.123', '12345678901234567'])(
    'refuses to send an invalid minAmount (%s)',
    (minAmount) => {
      expect(() =>
        service.create(42, { title: 'T', description: '', minAmount, limit: null })
      ).toThrow();
      http.expectNone(`${base}/42/reward-tiers`);
    }
  );
});
