import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { environment } from '../../../../environments/environment';
import { CampaignReviewService } from './campaign-review.service';

describe('CampaignReviewService', () => {
  let service: CampaignReviewService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });
    service = TestBed.inject(CampaignReviewService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should call GET /api/campaigns/pending-review with page and pageSize', () => {
    service.getPendingReview(2, 10).subscribe();

    const req = httpMock.expectOne(
      `${environment.apiUrl}/campaigns/pending-review?page=2&pageSize=10`
    );
    expect(req.request.method).toBe('GET');
    req.flush({ items: [], totalCount: 0, page: 2, pageSize: 10, totalPages: 1 });
  });

  it('should call POST /api/campaigns/{id}/approve', () => {
    service.approve(5).subscribe();

    const req = httpMock.expectOne(`${environment.apiUrl}/campaigns/5/approve`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({});
    req.flush({ id: 5, status: 'Live' });
  });

  it('should call POST /api/campaigns/{id}/reject with reason', () => {
    service.reject(5, 'Incomplete details').subscribe();

    const req = httpMock.expectOne(`${environment.apiUrl}/campaigns/5/reject`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ reason: 'Incomplete details' });
    req.flush({ id: 5, status: 'Rejected' });
  });
});
