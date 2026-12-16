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
});
