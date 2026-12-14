import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';

import {
  describe,
  it,
  expect,
  beforeEach,
  afterEach,
  vi,
} from 'vitest';

import { App } from './app';
import { AuthService } from './core/services/auth.service';
import { authGuard } from './core/guards/auth.guard';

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
        provideHttpClient(),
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
});