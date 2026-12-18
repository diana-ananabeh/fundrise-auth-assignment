import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';

import { environment } from '../../../../environments/environment';
import { SKIP_ERROR_TOAST } from '../../../core/http/context-tokens';
import { OwnerCampaignService } from './owner-campaign.service';

describe('OwnerCampaignService', () => {
  let service: OwnerCampaignService;
  let httpMock: HttpTestingController;

  const apiUrl = `${environment.apiUrl}/campaigns`;
  const request = {
    title: 'Precision test',
    summary: 'Summary',
    story: 'Story',
    categoryId: 1,
    goal: '9999999999999999.99',
    durationDays: 30,
    coverImageUrl: null,
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });

    service = TestBed.inject(OwnerCampaignService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('sends the campaign goal as an exact JSON decimal number on create', () => {
    service.create(request).subscribe();

    const req = httpMock.expectOne(apiUrl);

    expect(req.request.method).toBe('POST');
    expect(req.request.headers.get('Content-Type')).toBe('application/json');
    expect(req.request.body).toContain('"goal":9999999999999999.99');
    expect(req.request.body).not.toContain('"goal":"9999999999999999.99"');
    expect(req.request.context.get(SKIP_ERROR_TOAST)).toBe(true);

    req.flush({});
  });

  it('normalizes leading zeroes before writing the JSON decimal token', () => {
    service.create({ ...request, goal: '0001.25' }).subscribe();

    const req = httpMock.expectOne(apiUrl);

    expect(req.request.body).toContain('"goal":1.25');
    expect(req.request.body).not.toContain('"goal":0001.25');

    req.flush({});
  });

  it('sends the campaign goal as an exact JSON decimal number on update', () => {
    service.update(42, request).subscribe();

    const req = httpMock.expectOne(`${apiUrl}/42`);

    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toContain('"goal":9999999999999999.99');
    expect(req.request.context.get(SKIP_ERROR_TOAST)).toBe(true);

    req.flush({});
  });

  describe('FE-19 my campaigns, submit and resubmit', () => {
    it('GETs /campaigns/mine with the page and page size', () => {
      let result: unknown;
      service.getMine(2, 10).subscribe((r) => (result = r));

      const req = httpMock.expectOne(
        (r) => r.url === `${apiUrl}/mine` && r.method === 'GET'
      );

      expect(req.request.params.get('page')).toBe('2');
      expect(req.request.params.get('pageSize')).toBe('10');
      expect(req.request.context.get(SKIP_ERROR_TOAST)).toBe(true);

      req.flush({ items: [], totalCount: 0, page: 2, pageSize: 10, totalPages: 0 });
      expect(result).toEqual({ items: [], totalCount: 0, page: 2, pageSize: 10, totalPages: 0 });
    });

    it('defaults to page 1 with 10 items', () => {
      service.getMine().subscribe();

      const req = httpMock.expectOne((r) => r.url === `${apiUrl}/mine`);

      expect(req.request.params.get('page')).toBe('1');
      expect(req.request.params.get('pageSize')).toBe('10');
      req.flush({ items: [] });
    });

    it('POSTs /campaigns/{id}/submit without a body', () => {
      service.submit(42).subscribe();

      const req = httpMock.expectOne(`${apiUrl}/42/submit`);

      expect(req.request.method).toBe('POST');
      expect(req.request.body).toBeNull();
      expect(req.request.context.get(SKIP_ERROR_TOAST)).toBe(true);
      req.flush({ id: 42, status: 'PendingReview' });
    });

    it('POSTs /campaigns/{id}/resubmit without a body', () => {
      service.resubmit(42).subscribe();

      const req = httpMock.expectOne(`${apiUrl}/42/resubmit`);

      expect(req.request.method).toBe('POST');
      expect(req.request.body).toBeNull();
      expect(req.request.context.get(SKIP_ERROR_TOAST)).toBe(true);
      req.flush({ id: 42, status: 'PendingReview' });
    });
  });
});
