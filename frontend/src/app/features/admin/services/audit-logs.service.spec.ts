import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { environment } from '../../../../environments/environment';
import { SKIP_ERROR_TOAST } from '../../../core/http/context-tokens';
import { AuditLogsService } from './audit-logs.service';

describe('AuditLogsService', () => {
  let service: AuditLogsService;
  let http: HttpTestingController;

  const url = `${environment.apiUrl}/admin/audit-logs`;

  const response = {
    items: [],
    totalCount: 0,
    page: 1,
    pageSize: 20,
    totalPages: 0,
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });

    service = TestBed.inject(AuditLogsService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('should create', () => {
    expect(service).toBeTruthy();
  });

  it('should request default pagination without optional filters', () => {
    service.getAuditLogs().subscribe(result => {
      expect(result).toEqual(response);
    });

    const req = http.expectOne(r => r.url === url);

    expect(req.request.method).toBe('GET');
    expect(req.request.params.get('page')).toBe('1');
    expect(req.request.params.get('pageSize')).toBe('20');
    expect(req.request.params.keys().sort()).toEqual(['page', 'pageSize']);
    expect(req.request.context.get(SKIP_ERROR_TOAST)).toBe(true);

    req.flush(response);
  });

  it('should send all filters and pagination parameters', () => {
    service.getAuditLogs({
      userId: 5,
      action: ' CategoryCreated ',
      from: '2026-12-01T00:00:00.000Z',
      to: '2026-12-18T23:59:00.000Z',
      page: 2,
      pageSize: 20,
    }).subscribe();

    const req = http.expectOne(r => r.url === url);

    expect(req.request.params.get('userId')).toBe('5');
    expect(req.request.params.get('action')).toBe('CategoryCreated');
    expect(req.request.params.get('from')).toBe('2026-12-01T00:00:00.000Z');
    expect(req.request.params.get('to')).toBe('2026-12-18T23:59:00.000Z');
    expect(req.request.params.get('page')).toBe('2');
    expect(req.request.params.get('pageSize')).toBe('20');

    req.flush(response);
  });

  it('should omit null and blank filters', () => {
    service.getAuditLogs({
      userId: null,
      action: ' ',
      from: null,
      to: null,
    }).subscribe();

    const req = http.expectOne(r => r.url === url);

    expect(req.request.params.keys().sort()).toEqual(['page', 'pageSize']);

    req.flush(response);
  });

  it.each([400, 401, 403, 500])('should propagate HTTP %s errors', status => {
    service.getAuditLogs().subscribe({
      next: () => { throw new Error('Expected HTTP error'); },
      error: error => expect(error.status).toBe(status),
    });

    const req = http.expectOne(r => r.url === url);
    req.flush({ detail: 'Request failed' }, {
      status,
      statusText: 'Request failed',
    });
  });
});
