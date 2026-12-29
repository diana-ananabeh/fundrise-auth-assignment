import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { environment } from '../../../../environments/environment';
import { FollowService } from './follow.service';

describe('FollowService', () => {
  let service: FollowService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(FollowService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should call POST /api/campaigns/{id}/follow', () => {
    service.follow(10).subscribe();
    const req = httpMock.expectOne(`${environment.apiUrl}/campaigns/10/follow`);
    expect(req.request.method).toBe('POST');
    req.flush({ campaignId: 10, followedAt: '2026-12-01T00:00:00Z' });
  });

  it('should call DELETE /api/campaigns/{id}/follow', () => {
    service.unfollow(10).subscribe();
    const req = httpMock.expectOne(`${environment.apiUrl}/campaigns/10/follow`);
    expect(req.request.method).toBe('DELETE');
    req.flush(null);
  });

  it('should call GET /api/me/followed-campaigns with page and pageSize', () => {
    service.getFollowed(2, 10).subscribe();
    const req = httpMock.expectOne(
      `${environment.apiUrl}/me/followed-campaigns?page=2&pageSize=10`
    );
    expect(req.request.method).toBe('GET');
    req.flush({ items: [], totalCount: 0, page: 2, pageSize: 10, totalPages: 1 });
  });
});
