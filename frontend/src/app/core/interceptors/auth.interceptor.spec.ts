import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { environment } from '../../../environments/environment';
import { AuthService } from '../auth/auth.service';
import { ToastService } from '../toast/toast.service';
import { authInterceptor } from './auth.interceptor';

describe('authInterceptor', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;

  const toastMock = {
    showError: vi.fn(),
    showSuccess: vi.fn(),
    showInfo: vi.fn(),
  };

  const authMock = {
    token: vi.fn(() => null as string | null),
    logout: vi.fn(),
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        { provide: ToastService, useValue: toastMock },
        { provide: AuthService, useValue: authMock },
      ],
    });

    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
    toastMock.showError.mockClear();
    authMock.logout.mockClear();
    authMock.token.mockReturnValue(null);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should not show a toast for 403 on campaign details (inline Access Denied)', () => {
    http.get(`${environment.apiUrl}/campaigns/4/details`).subscribe({
      error: () => undefined,
    });

    const req = httpMock.expectOne(
      `${environment.apiUrl}/campaigns/4/details`,
    );
    req.flush(
      { detail: 'You are not allowed to view this campaign.' },
      { status: 403, statusText: 'Forbidden' },
    );

    expect(toastMock.showError).not.toHaveBeenCalled();
  });

  it('should not show a toast for 404 on campaign details', () => {
    http.get(`${environment.apiUrl}/campaigns/99/details`).subscribe({
      error: () => undefined,
    });

    const req = httpMock.expectOne(
      `${environment.apiUrl}/campaigns/99/details`,
    );
    req.flush(
      { detail: 'Campaign not found.' },
      { status: 404, statusText: 'Not Found' },
    );

    expect(toastMock.showError).not.toHaveBeenCalled();
  });

  it('should still show a toast for 403 on other API endpoints', () => {
    http.get(`${environment.apiUrl}/campaigns/4`).subscribe({
      error: () => undefined,
    });

    const req = httpMock.expectOne(`${environment.apiUrl}/campaigns/4`);
    req.flush(
      { detail: 'Forbidden resource.' },
      { status: 403, statusText: 'Forbidden' },
    );

    expect(toastMock.showError).toHaveBeenCalledWith('Forbidden resource.');
  });

  it('should still show a toast for 500 on campaign details', () => {
    http.get(`${environment.apiUrl}/campaigns/4/details`).subscribe({
      error: () => undefined,
    });

    const req = httpMock.expectOne(
      `${environment.apiUrl}/campaigns/4/details`,
    );
    req.flush(
      { detail: 'Server failure' },
      { status: 500, statusText: 'Server Error' },
    );

    expect(toastMock.showError).toHaveBeenCalledWith('Server failure');
  });
});
