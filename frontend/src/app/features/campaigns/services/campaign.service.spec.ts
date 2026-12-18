import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';

import { environment } from '../../../../environments/environment';
import { SKIP_ERROR_TOAST } from '../../../core/http/context-tokens';
import { HttpErrorResponse } from '@angular/common/http';
import { CampaignService, addExactTierAmounts } from './campaign.service';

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

  describe('exactMoney', () => {
    const url = `${environment.apiUrl}/campaigns/42/details`;

    it('keeps tier amounts exact as minAmountExact beside the numeric minAmount', () => {
      let result: any;
      service
        .getDetails(42, { exactMoney: true })
        .subscribe((r) => (result = r));

      const req = http.expectOne(url);

      expect(req.request.responseType).toBe('text');
      req.flush(
        '{"id":42,"goal":1500,"rewardTiers":[' +
          '{"id":1,"title":"A","minAmount":1234567890123456.78,"limit":null},' +
          '{"id":2,"title":"B","minAmount":25,"limit":3}]}'
      );

      expect(result.rewardTiers[0].minAmountExact).toBe('1234567890123456.78');
      expect(typeof result.rewardTiers[0].minAmount).toBe('number');
      expect(result.rewardTiers[1].minAmountExact).toBe('25');
      expect(result.goal).toBe(1500);
    });

    it('can still skip the global error toast', () => {
      service.getDetails(42, { exactMoney: true, skipErrorToast: true }).subscribe();

      const req = http.expectOne(url);

      expect(req.request.context.get(SKIP_ERROR_TOAST)).toBe(true);
      req.flush('{}');
    });

    it('restores the JSON problem details from a text error body', () => {
      let error: unknown;
      service
        .getDetails(42, { exactMoney: true })
        .subscribe({ error: (e) => (error = e) });

      http
        .expectOne(url)
        .flush(JSON.stringify({ status: 403, detail: 'Not your campaign.' }), {
          status: 403,
          statusText: 'Forbidden',
        });

      expect(error).toBeInstanceOf(HttpErrorResponse);
      expect((error as HttpErrorResponse).status).toBe(403);
      expect((error as HttpErrorResponse).error).toEqual({
        status: 403,
        detail: 'Not your campaign.',
      });
    });

    it('passes a non-JSON error body through unchanged', () => {
      let error: unknown;
      service
        .getDetails(42, { exactMoney: true })
        .subscribe({ error: (e) => (error = e) });

      http.expectOne(url).flush('Bad gateway', { status: 502, statusText: 'Bad Gateway' });

      expect((error as HttpErrorResponse).status).toBe(502);
      expect((error as HttpErrorResponse).error).toBe('Bad gateway');
    });

    it('default path is unchanged and still returns JSON objects', () => {
      let result: any;
      service.getDetails(42).subscribe((r) => (result = r));

      http.expectOne(url).flush({ id: 42, rewardTiers: [] });

      expect(result).toEqual({ id: 42, rewardTiers: [] });
    });
  });

  describe('addExactTierAmounts', () => {
    it('only touches numeric minAmount tokens', () => {
      expect(addExactTierAmounts('{"minAmount":10.50}')).toBe(
        '{"minAmount":10.50,"minAmountExact":"10.50"}'
      );
      expect(addExactTierAmounts('{"minAmount": 7}')).toBe(
        '{"minAmount":7,"minAmountExact":"7"}'
      );
    });

    it('ignores minAmount text inside JSON strings and non-numeric values', () => {
      const text = '{"story":"\\"minAmount\\":5","minAmount":null}';

      expect(addExactTierAmounts(text)).toBe(text);
    });
  });
});
