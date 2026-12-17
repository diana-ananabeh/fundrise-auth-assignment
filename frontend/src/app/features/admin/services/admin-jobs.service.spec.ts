import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { environment } from '../../../../environments/environment';
import { SKIP_ERROR_TOAST } from '../../../core/http/context-tokens';
import { AdminJobsService } from './admin-jobs.service';

describe('AdminJobsService', () => {
  let service: AdminJobsService;
  let httpMock: HttpTestingController;

  const apiUrl = `${environment.apiUrl}/admin/jobs`;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });

    service = TestBed.inject(AdminJobsService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('should POST trigger for close-ended-campaigns', () => {
    let body: { jobId: string; message: string } | undefined;

    service.trigger('close-ended-campaigns').subscribe((res) => {
      body = res;
    });

    const req = httpMock.expectOne(
      `${apiUrl}/close-ended-campaigns/trigger`,
    );

    expect(req.request.method).toBe('POST');
    expect(req.request.body).toBeNull();
    expect(req.request.context.get(SKIP_ERROR_TOAST)).toBe(true);

    req.flush(
      {
        jobId: 'close-ended-campaigns',
        message: 'Job queued. Check the console log or /hangfire.',
      },
      { status: 202, statusText: 'Accepted' },
    );

    expect(body).toEqual({
      jobId: 'close-ended-campaigns',
      message: 'Job queued. Check the console log or /hangfire.',
    });
  });

  it('should POST trigger for ending-soon', () => {
    service.trigger('ending-soon').subscribe();

    const req = httpMock.expectOne(`${apiUrl}/ending-soon/trigger`);
    expect(req.request.method).toBe('POST');
    req.flush(
      { jobId: 'ending-soon', message: 'Job queued.' },
      { status: 202, statusText: 'Accepted' },
    );
  });

  it('should POST trigger for cleanup-pending-pledges', () => {
    service.trigger('cleanup-pending-pledges').subscribe();

    const req = httpMock.expectOne(
      `${apiUrl}/cleanup-pending-pledges/trigger`,
    );
    expect(req.request.method).toBe('POST');
    req.flush(
      { jobId: 'cleanup-pending-pledges', message: 'Job queued.' },
      { status: 202, statusText: 'Accepted' },
    );
  });

  it('should propagate 404 for unknown job', () => {
    let status = 0;

    service.trigger('close-ended-campaigns').subscribe({
      error: (err) => (status = err.status),
    });

    const req = httpMock.expectOne(
      `${apiUrl}/close-ended-campaigns/trigger`,
    );

    req.flush(
      { detail: "Unknown job 'close-ended-campaigns'." },
      { status: 404, statusText: 'Not Found' },
    );

    expect(status).toBe(404);
  });
});
