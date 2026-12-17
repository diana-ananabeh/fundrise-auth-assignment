import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { environment } from '../../../../environments/environment';
import { CampaignUpdatesService } from './campaign-updates.service';

describe('CampaignUpdatesService', () => {
  let service: CampaignUpdatesService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(CampaignUpdatesService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should call GET /api/campaigns/{id}/updates with page and pageSize', () => {
    service.getUpdates(7, 2, 10).subscribe();

    const req = httpMock.expectOne(
      `${environment.apiUrl}/campaigns/7/updates?page=2&pageSize=10`
    );
    expect(req.request.method).toBe('GET');
    req.flush({ items: [], totalCount: 0, page: 2, pageSize: 10, totalPages: 1 });
  });

  it('should call POST /api/campaigns/{id}/updates with payload', () => {
    const body = { title: 'Milestone', text: '50% funded!', imageUrl: null };
    service.createUpdate(7, body).subscribe();

    const req = httpMock.expectOne(`${environment.apiUrl}/campaigns/7/updates`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(body);
    req.flush({ id: 1, campaignId: 7, ...body, createdAt: '2026-12-01T00:00:00Z' });
  });
});
