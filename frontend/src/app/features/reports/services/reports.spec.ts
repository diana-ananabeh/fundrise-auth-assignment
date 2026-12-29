import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { environment } from '../../../../environments/environment';
import { SKIP_ERROR_TOAST } from '../../../core/http/context-tokens';
import { ReportsService } from './reports';

describe('ReportsService', () => {
  let service: ReportsService;
  let http: HttpTestingController;

  const dates = {
    startDate: '2026-01-01',
    endDate: '2026-12-31',
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });

    service = TestBed.inject(ReportsService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  it('should create', () => {
    expect(service).toBeTruthy();
  });

  for (const format of ['excel', 'pdf'] as const) {
    it(`should download a ${format} report with dates and response headers`, () => {
      const extension = format === 'excel' ? 'xlsx' : 'pdf';

      const contentType =
        format === 'excel'
          ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
          : 'application/pdf';

      const blob = new Blob(['report'], { type: contentType });
      const disposition = `attachment; filename="report.${extension}"`;

      let receivedBlob: Blob | null = null;
      let receivedDisposition: string | null = null;

      service.downloadReport(format, dates).subscribe((response) => {
        receivedBlob = response.body;
        receivedDisposition = response.headers.get('Content-Disposition');
      });

      const request = http.expectOne(
        (req) =>
          req.url === `${environment.apiUrl}/reports/campaigns/${format}`,
      );

      expect(request.request.method).toBe('GET');
      expect(request.request.params.get('startDate')).toBe(dates.startDate);
      expect(request.request.params.get('endDate')).toBe(dates.endDate);
      expect(request.request.responseType).toBe('blob');
      expect(request.request.context.get(SKIP_ERROR_TOAST)).toBe(true);

      request.flush(blob, {
        headers: {
          'Content-Type': contentType,
          'Content-Disposition': disposition,
        },
      });

      expect(receivedBlob).toEqual(blob);
      expect(receivedDisposition).toBe(disposition);
    });
  }

  it('should propagate blob API errors', () => {
    const errorBlob = new Blob(
      [JSON.stringify({ detail: 'Invalid date range.' })],
      { type: 'application/problem+json' },
    );

    let receivedStatus = 0;
    let receivedError: unknown;

    service.downloadReport('pdf', dates).subscribe({
      error: (error) => {
        receivedStatus = error.status;
        receivedError = error.error;
      },
    });

    const request = http.expectOne(
      (req) =>
        req.url === `${environment.apiUrl}/reports/campaigns/pdf`,
    );

    request.flush(errorBlob, {
      status: 400,
      statusText: 'Bad Request',
    });

    expect(receivedStatus).toBe(400);
    expect(receivedError).toEqual(errorBlob);
  });
});
