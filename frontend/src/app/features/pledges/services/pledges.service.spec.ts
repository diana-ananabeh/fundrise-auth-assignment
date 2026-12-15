import {
  HttpResponse,
  provideHttpClient,
} from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { environment } from '../../../../environments/environment';
import { SKIP_ERROR_TOAST } from '../../../core/interceptors/auth.interceptor';
import { PledgesService } from './pledges.service';

describe('PledgesService', () => {
  let service: PledgesService;
  let httpMock: HttpTestingController;

  const apiUrl = `${environment.apiUrl}/pledges`;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });

    service = TestBed.inject(PledgesService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should request current user pledges', () => {
    service.getMyPledges().subscribe((response) => {
      expect(response).toEqual([]);
    });

    const req = httpMock.expectOne(`${apiUrl}/my`);

    expect(req.request.method).toBe('GET');
    expect(req.request.responseType).toBe('json');
    expect(req.request.context.get(SKIP_ERROR_TOAST)).toBe(true);

    req.flush([]);
  });

  it('should download a receipt as a Blob with full HTTP response', () => {
    const pledgeId = 1;

    const pdf = new Blob(['%PDF-1.7'], {
      type: 'application/pdf',
    });

    let result: HttpResponse<Blob> | undefined;

    service.downloadReceipt(pledgeId).subscribe((response) => {
      result = response;
    });

    const req = httpMock.expectOne(
      `${apiUrl}/${pledgeId}/receipt`,
    );

    expect(req.request.method).toBe('GET');
    expect(req.request.responseType).toBe('blob');
    expect(req.request.context.get(SKIP_ERROR_TOAST)).toBe(true);

    req.flush(pdf, {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': 'attachment; filename="receipt-1.pdf"',
      },
    });

    expect(result).toBeInstanceOf(HttpResponse);
    expect(result?.status).toBe(200);
    expect(result?.body).toEqual(pdf);
    expect(result?.headers.get('Content-Disposition')).toBe(
      'attachment; filename="receipt-1.pdf"',
    );
  });
});