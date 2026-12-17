import { HttpClient, HttpContext, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';

import { environment } from '../../../environments/environment';
import { AuthService } from '../auth/auth.service';
import { ToastService } from '../toast/toast.service';
import { authInterceptor } from './auth.interceptor';
import { SKIP_ERROR_TOAST } from '../http/context-tokens';

describe('authInterceptor', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;

  const url = `${environment.apiUrl}/pledges/1/receipt`;

  const auth = {
    token: vi.fn(),
    logout: vi.fn(),
  };

  const router = {
    url: '/my-pledges',
    navigate: vi.fn(),
  };

  const toast = {
    showError: vi.fn(),
  };

  beforeEach(() => {
    vi.resetAllMocks();

    auth.token.mockReturnValue('test-token');
    router.navigate.mockResolvedValue(true);

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: auth },
        { provide: Router, useValue: router },
        { provide: ToastService, useValue: toast },
      ],
    });

    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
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

    expect(toast.showError).not.toHaveBeenCalled();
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

    expect(toast.showError).not.toHaveBeenCalled();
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

    expect(toast.showError).toHaveBeenCalledWith('Forbidden resource.');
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

    expect(toast.showError).toHaveBeenCalledWith('Server failure');
  });

  it('should attach the authorization token', () => {
    http
      .get(url, {
        responseType: 'blob',
      })
      .subscribe();

    const req = httpMock.expectOne(url);

    expect(req.request.headers.get('Authorization')).toBe('Bearer test-token');

    req.flush(new Blob(['%PDF-1.7']));
  });

  it('should logout and redirect on Blob 401', async () => {
    const errorHandler = vi.fn();

    http
      .get(url, {
        responseType: 'blob',
        context: new HttpContext().set(SKIP_ERROR_TOAST, true),
      })
      .subscribe({
        error: errorHandler,
      });

    const req = httpMock.expectOne(url);

    req.flush(new Blob(['Unauthorized']), {
      status: 401,
      statusText: 'Unauthorized',
    });

    expect(auth.logout).toHaveBeenCalledTimes(1);

    expect(router.navigate).toHaveBeenCalledWith(['/login'], {
      queryParams: {
        returnUrl: '/my-pledges',
      },
    });

    expect(toast.showError).not.toHaveBeenCalled();
    expect(errorHandler).toHaveBeenCalledTimes(1);

    await router.navigate.mock.results[0].value;
  });

  it.each([403, 404, 500])('should suppress duplicate error toast for Blob %s', (status) => {
    const errorHandler = vi.fn();

    http
      .get(url, {
        responseType: 'blob',
        context: new HttpContext().set(SKIP_ERROR_TOAST, true),
      })
      .subscribe({
        error: errorHandler,
      });

    const req = httpMock.expectOne(url);

    req.flush(new Blob(['Request failed']), {
      status,
      statusText: 'Request failed',
    });

    expect(toast.showError).not.toHaveBeenCalled();
    expect(auth.logout).not.toHaveBeenCalled();
    expect(errorHandler).toHaveBeenCalledTimes(1);
  });

  it('should display a Blob error toast when not suppressed', async () => {
    const errorHandler = vi.fn();

    http
      .get(url, {
        responseType: 'blob',
      })
      .subscribe({
        error: errorHandler,
      });

    const req = httpMock.expectOne(url);

    const blob = new Blob([JSON.stringify({ detail: 'Access denied.' })], {
      type: 'application/problem+json',
    });

    req.flush(blob, {
      status: 403,
      statusText: 'Forbidden',
    });

    await vi.waitFor(() => {
      expect(toast.showError).toHaveBeenCalledTimes(1);

      expect(toast.showError).toHaveBeenCalledWith('Access denied.');

      expect(errorHandler).toHaveBeenCalledTimes(1);
    });
  });

  it('should preserve normal JSON error handling', () => {
    const errorHandler = vi.fn();

    http.get(`${environment.apiUrl}/pledges/my`).subscribe({
      error: errorHandler,
    });

    const req = httpMock.expectOne(`${environment.apiUrl}/pledges/my`);

    req.flush(
      { detail: 'Server error.' },
      {
        status: 500,
        statusText: 'Internal Server Error',
      },
    );

    expect(toast.showError).toHaveBeenCalledWith('Server error.');

    expect(errorHandler).toHaveBeenCalledTimes(1);
  });

  it('should logout and redirect on JSON 401 from my pledges', async () => {
    const errorHandler = vi.fn();
    const myUrl = `${environment.apiUrl}/pledges/my`;

    http
      .get(myUrl, {
        context: new HttpContext().set(SKIP_ERROR_TOAST, true),
      })
      .subscribe({
        error: errorHandler,
      });

    const req = httpMock.expectOne(myUrl);

    expect(req.request.responseType).toBe('json');

    req.flush(
      { detail: 'Unauthorized' },
      {
        status: 401,
        statusText: 'Unauthorized',
      },
    );

    expect(auth.logout).toHaveBeenCalledTimes(1);

    expect(router.navigate).toHaveBeenCalledWith(['/login'], {
      queryParams: {
        returnUrl: '/my-pledges',
      },
    });

    expect(toast.showError).not.toHaveBeenCalled();
    expect(errorHandler).toHaveBeenCalledTimes(1);

    await router.navigate.mock.results[0].value;
  });
});
