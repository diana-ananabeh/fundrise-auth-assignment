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
});
