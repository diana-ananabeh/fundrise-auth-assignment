import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';

import {
  HttpClient,
  provideHttpClient,
  withInterceptors,
} from '@angular/common/http';

import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';

import {
  describe,
  it,
  expect,
  beforeEach,
  afterEach,
  vi,
} from 'vitest';

import { App } from './app';
import { AuthService } from './core/auth/auth.service';
import { authGuard } from './core/guards/auth.guard';
import { authInterceptor } from './core/interceptors/auth.interceptor';
import { environment } from '../environments/environment';

@Component({
  standalone: true,
  template: '<p>Test Page</p>',
})
class TestPage {}

describe('App', () => {
  let auth: AuthService;
  let router: Router;

  const storageKey = 'fundrise_session';

  beforeEach(async () => {
    localStorage.removeItem(storageKey);

    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideHttpClient(
          withInterceptors([authInterceptor])
        ),
        provideHttpClientTesting(),
        provideRouter([
          {
            path: 'campaigns',
            component: TestPage,
          },
          {
            path: 'login',
            component: TestPage,
          },
          {
            path: 'profile',
            component: TestPage,
            canActivate: [authGuard],
          },
          {
            path: 'admin',
            canActivateChild: [authGuard],
            children: [
              {
                path: 'dashboard',
                component: TestPage,
              },
            ],
          },
        ]),
      ],
    }).compileComponents();

    auth = TestBed.inject(AuthService);
    router = TestBed.inject(Router);
  });

  afterEach(() => {
    auth.logout();
    TestBed.resetTestingModule();
    localStorage.removeItem(storageKey);
    vi.restoreAllMocks();
  });

  function createSession(): void {
    auth.saveSession({
      id: 1,
      fullName: 'Test Admin',
      email: 'admin@example.com',
      role: 'Admin',
      token: 'test-jwt-token',
      expiresAt: new Date(
        Date.now() + 60000
      ).toISOString(),
    });
  }

  function expireSession(): void {
    const futureTime = Date.now() + 120000;

    const clock = vi
      .spyOn(Date, 'now')
      .mockReturnValue(futureTime);

    try {
      auth.checkExpiry();
    } finally {
      clock.mockRestore();
    }
  }

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);

    expect(fixture.componentInstance).toBeTruthy();
  });

  it('should redirect to login when session expires on a protected route', async () => {
    createSession();

    const fixture = TestBed.createComponent(App);

    fixture.detectChanges();
    await fixture.whenStable();

    await router.navigateByUrl('/profile');

    fixture.detectChanges();
    await fixture.whenStable();

    expect(router.url).toBe('/profile');
    expect(auth.isLoggedIn()).toBe(true);

    expireSession();

    fixture.detectChanges();
    await fixture.whenStable();

    expect(auth.isLoggedIn()).toBe(false);
    expect(auth.session()).toBeNull();

    expect(router.url).toBe(
      '/login?returnUrl=%2Fprofile'
    );
  });

  it('should preserve query parameters and fragments after session expiry', async () => {
    createSession();

    const fixture = TestBed.createComponent(App);

    fixture.detectChanges();
    await fixture.whenStable();

    const requestedUrl =
      '/profile?tab=settings#details';

    await router.navigateByUrl(requestedUrl);

    fixture.detectChanges();
    await fixture.whenStable();

    expect(router.url).toBe(requestedUrl);

    expireSession();

    fixture.detectChanges();
    await fixture.whenStable();

    const result = router.parseUrl(router.url);

    expect(router.url.split('?')[0]).toBe('/login');

    expect(result.queryParams['returnUrl']).toBe(
      requestedUrl
    );
  });

  it('should redirect from protected child routes after session expiry', async () => {
    createSession();

    const fixture = TestBed.createComponent(App);

    fixture.detectChanges();
    await fixture.whenStable();

    await router.navigateByUrl('/admin/dashboard');

    fixture.detectChanges();
    await fixture.whenStable();

    expect(router.url).toBe('/admin/dashboard');

    expireSession();

    fixture.detectChanges();
    await fixture.whenStable();

    expect(router.url).toBe(
      '/login?returnUrl=%2Fadmin%2Fdashboard'
    );
  });

  it('should not redirect users from public routes after session expiry', async () => {
    createSession();

    const fixture = TestBed.createComponent(App);

    fixture.detectChanges();
    await fixture.whenStable();

    await router.navigateByUrl('/campaigns');

    fixture.detectChanges();
    await fixture.whenStable();

    expect(router.url).toBe('/campaigns');

    expireSession();

    fixture.detectChanges();
    await fixture.whenStable();

    expect(auth.isLoggedIn()).toBe(false);
    expect(router.url).toBe('/campaigns');
  });

  it('should redirect to login after manual logout on a protected route', async () => {
    createSession();

    const fixture = TestBed.createComponent(App);

    fixture.detectChanges();
    await fixture.whenStable();

    await router.navigateByUrl('/profile');

    fixture.detectChanges();
    await fixture.whenStable();

    auth.logout();

    fixture.detectChanges();
    await fixture.whenStable();

    expect(auth.isLoggedIn()).toBe(false);
    expect(localStorage.getItem(storageKey)).toBeNull();

    expect(router.url).toBe(
      '/login?returnUrl=%2Fprofile'
    );
  });

  it('should redirect to login when another tab ends the session', async () => {
    createSession();

    const fixture = TestBed.createComponent(App);

    fixture.detectChanges();
    await fixture.whenStable();

    await router.navigateByUrl('/profile');

    fixture.detectChanges();
    await fixture.whenStable();

    const oldValue = localStorage.getItem(storageKey);

    localStorage.removeItem(storageKey);

    window.dispatchEvent(
      new StorageEvent('storage', {
        key: storageKey,
        oldValue,
        newValue: null,
        storageArea: localStorage,
      })
    );

    fixture.detectChanges();
    await fixture.whenStable();

    expect(auth.isLoggedIn()).toBe(false);

    expect(router.url).toBe(
      '/login?returnUrl=%2Fprofile'
    );
  });

  it('should not trigger a duplicate login redirect during an existing navigation', async () => {
    createSession();

    const fixture = TestBed.createComponent(App);

    fixture.detectChanges();
    await fixture.whenStable();

    await router.navigateByUrl('/profile');

    fixture.detectChanges();
    await fixture.whenStable();

    const navigateSpy = vi.spyOn(router, 'navigate');

    auth.logout();

    const navigation = router.navigate(['/login'], {
      queryParams: {
        returnUrl: '/profile',
      },
    });

    fixture.detectChanges();

    await navigation;
    await fixture.whenStable();

    expect(navigateSpy).toHaveBeenCalledTimes(1);

    expect(router.url).toBe(
      '/login?returnUrl=%2Fprofile'
    );
  });

  it('should recheck authentication after navigation completes', async () => {
    createSession();

    const fixture = TestBed.createComponent(App);

    fixture.detectChanges();
    await fixture.whenStable();

    await router.navigateByUrl('/profile');

    fixture.detectChanges();
    await fixture.whenStable();

    const navigation = router.navigateByUrl(
      '/profile?tab=settings'
    );

    expireSession();

    fixture.detectChanges();

    await navigation;
    await fixture.whenStable();

    expect(auth.isLoggedIn()).toBe(false);

    expect(router.url.split('?')[0]).toBe('/login');

    expect(
      router.parseUrl(router.url).queryParams['returnUrl']
    ).toBe('/profile?tab=settings');
  });

  it('should handle a 401 response without duplicate login redirects', async () => {
    createSession();

    const fixture = TestBed.createComponent(App);
    const http = TestBed.inject(HttpClient);
    const httpMock = TestBed.inject(HttpTestingController);

    fixture.detectChanges();
    await fixture.whenStable();

    await router.navigateByUrl('/admin/dashboard');

    fixture.detectChanges();
    await fixture.whenStable();

    expect(router.url).toBe('/admin/dashboard');
    expect(auth.isLoggedIn()).toBe(true);

    const navigateSpy = vi.spyOn(router, 'navigate');
    const errorSpy = vi.fn();

    const apiUrl =
      `${environment.apiUrl}/admin/dashboard/kpis`;

    http.get(apiUrl).subscribe({
      error: errorSpy,
    });

    const request = httpMock.expectOne(apiUrl);

    expect(request.request.headers.get('Authorization')).toBe(
      'Bearer test-jwt-token'
    );

    request.flush(
      { detail: 'Unauthorized' },
      {
        status: 401,
        statusText: 'Unauthorized',
      }
    );

    fixture.detectChanges();
    await fixture.whenStable();

    expect(errorSpy).toHaveBeenCalledOnce();
    expect(auth.isLoggedIn()).toBe(false);
    expect(auth.session()).toBeNull();
    expect(auth.token()).toBeNull();
    expect(localStorage.getItem(storageKey)).toBeNull();

    expect(navigateSpy).toHaveBeenCalledTimes(1);

    expect(router.url).toBe(
      '/login?returnUrl=%2Fadmin%2Fdashboard'
    );

    httpMock.verify();
  });
});