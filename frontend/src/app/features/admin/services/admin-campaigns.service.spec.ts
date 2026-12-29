import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { environment } from '../../../../environments/environment';
import { SKIP_ERROR_TOAST } from '../../../core/http/context-tokens';
import { AdminCampaignsService } from './admin-campaigns.service';

describe('AdminCampaignsService', () => {
  let service: AdminCampaignsService;
  let httpMock: HttpTestingController;

  const apiUrl = `${environment.apiUrl}/campaigns`;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });

    service = TestBed.inject(AdminCampaignsService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('should request live campaigns with default pagination', () => {
    service.getLiveCampaigns().subscribe();

    const req = httpMock.expectOne(`${apiUrl}?status=Live&page=1&pageSize=10`);

    expect(req.request.method).toBe('GET');
    expect(req.request.context.get(SKIP_ERROR_TOAST)).toBe(true);

    req.flush({
      items: [],
      totalCount: 0,
      page: 1,
      pageSize: 10,
      totalPages: 0,
    });
  });

  it('should send custom pagination parameters', () => {
    service.getLiveCampaigns(2, 20).subscribe();

    const req = httpMock.expectOne(`${apiUrl}?status=Live&page=2&pageSize=20`);

    expect(req.request.method).toBe('GET');

    req.flush({
      items: [],
      totalCount: 0,
      page: 2,
      pageSize: 20,
      totalPages: 2,
    });
  });

  it('should cancel a campaign with a trimmed reason', () => {
    service.cancel(6, '  Admin cancellation test  ').subscribe((result) => {
      expect(result.status).toBe('Cancelled');
    });

    const req = httpMock.expectOne(`${apiUrl}/6/cancel`);

    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      reason: 'Admin cancellation test',
    });
    expect(req.request.context.get(SKIP_ERROR_TOAST)).toBe(true);

    req.flush({ id: 6, status: 'Cancelled' });
  });

  it('should propagate cancellation errors', () => {
    let status = 0;

    service.cancel(6, 'Test').subscribe({
      error: (err) => (status = err.status),
    });

    const req = httpMock.expectOne(`${apiUrl}/6/cancel`);

    req.flush({ detail: 'Campaign is no longer live.' }, { status: 409, statusText: 'Conflict' });

    expect(status).toBe(409);
  });

  it.each(['Live', 'Successful', 'Failed'] as const)(
    'should send combined filters for %s campaigns',
    (status) => {
      service.getCampaigns(
        {
          status,
          search: '  Mobile Health  ',
          categoryId: 1,
          sort: 'MostFunded',
        },
        2,
        10,
      ).subscribe();

      const req = httpMock.expectOne(
        (request) => request.url === apiUrl,
      );

      expect(req.request.method).toBe('GET');
      expect(req.request.params.get('status')).toBe(status);
      expect(req.request.params.get('search')).toBe('Mobile Health');
      expect(req.request.params.get('categoryId')).toBe('1');
      expect(req.request.params.get('sort')).toBe('MostFunded');
      expect(req.request.params.get('page')).toBe('2');
      expect(req.request.params.get('pageSize')).toBe('10');
      expect(req.request.context.get(SKIP_ERROR_TOAST)).toBe(true);

      req.flush({
        items: [],
        totalCount: 0,
        page: 2,
        pageSize: 10,
        totalPages: 0,
      });
    },
  );

  it('should omit empty search and category filters', () => {
    service.getCampaigns({
      status: 'Live',
      search: '   ',
      categoryId: null,
    }).subscribe();

    const req = httpMock.expectOne(
      (request) => request.url === apiUrl,
    );

    expect(req.request.params.has('search')).toBe(false);
    expect(req.request.params.has('categoryId')).toBe(false);
    expect(req.request.params.get('status')).toBe('Live');

    req.flush({
      items: [],
      totalCount: 0,
      page: 1,
      pageSize: 10,
      totalPages: 0,
    });
  });
});
