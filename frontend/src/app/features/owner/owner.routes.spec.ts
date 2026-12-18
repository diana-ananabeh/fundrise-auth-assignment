import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, Routes, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { routes } from '../../app.routes';
import { AuthService } from '../../core/auth/auth.service';
import type { Role } from '../../core/models/role';
import { OWNER_ROUTES } from './owner.routes';

@Component({
  standalone: true,
  template: '<p>Test Page</p>',
})
class TestPage {}

/**
 * FR-10 / FE-19 access control for /owner/campaigns, using the real guards
 * and the real route configuration (only the page component is swapped out).
 */
describe('Owner "My campaigns" route access', () => {
  let auth: AuthService;
  let router: Router;

  const targetUrl = '/owner/campaigns';

  beforeEach(async () => {
    localStorage.removeItem('fundrise_session');

    const ownerRoute = routes
      .flatMap((route) => route.children ?? [])
      .find((route) => route.path === 'owner');

    const featureRoute = OWNER_ROUTES.find(
      (route) => route.path === 'campaigns' && route.pathMatch === 'full'
    );

    if (!ownerRoute || !featureRoute) {
      throw new Error('The real owner "campaigns" route is missing.');
    }

    const testRoutes: Routes = [
      { path: 'login', component: TestPage },
      { path: 'campaigns', component: TestPage },
      {
        ...ownerRoute,
        loadChildren: undefined,
        children: [
          {
            ...featureRoute,
            loadComponent: undefined,
            component: TestPage,
          },
        ],
      },
    ];

    await TestBed.configureTestingModule({
      providers: [provideRouter(testRoutes)],
    }).compileComponents();

    auth = TestBed.inject(AuthService);
    router = TestBed.inject(Router);
  });

  afterEach(() => {
    auth.logout();
    localStorage.removeItem('fundrise_session');
  });

  function createSession(role: Role, id = 1): void {
    auth.saveSession({
      id,
      fullName: 'Test User',
      email: `user${id}@example.com`,
      role,
      token: 'test-jwt-token',
      expiresAt: new Date(Date.now() + 60000).toISOString(),
    });
  }

  it('registers the page at /owner/campaigns', () => {
    const route = OWNER_ROUTES.find(
      (r) => r.path === 'campaigns' && r.pathMatch === 'full'
    );

    expect(route).toBeDefined();
    expect(route?.loadComponent).toBeTypeOf('function');
  });

  it('keeps the create and edit routes next to it', () => {
    const paths = OWNER_ROUTES.map((r) => r.path);

    expect(paths).toContain('campaigns/new');
    expect(paths).toContain('campaigns/:id/edit');
  });

  it('redirects guests to login with the return URL', async () => {
    const harness = await RouterTestingHarness.create();

    await harness.navigateByUrl(targetUrl);

    expect(router.url).toBe(`/login?returnUrl=${encodeURIComponent(targetUrl)}`);
  });

  it('denies Backers', async () => {
    createSession('Backer');
    const harness = await RouterTestingHarness.create();

    await harness.navigateByUrl(targetUrl);

    expect(router.url).toBe('/campaigns');
  });

  it('denies Admins (the owner area is for Campaign Owners)', async () => {
    createSession('Admin');
    const harness = await RouterTestingHarness.create();

    await harness.navigateByUrl(targetUrl);

    expect(router.url).toBe('/campaigns');
  });

  it('allows the Campaign Owner', async () => {
    createSession('CampaignOwner', 7);
    const harness = await RouterTestingHarness.create();

    await harness.navigateByUrl(targetUrl);

    expect(router.url).toBe(targetUrl);
  });

  it('allows another Campaign Owner too: each owner only gets their own list from the API', async () => {
    createSession('CampaignOwner', 8);
    const harness = await RouterTestingHarness.create();

    await harness.navigateByUrl(targetUrl);

    expect(router.url).toBe(targetUrl);
  });

  it('denies a session that has expired', async () => {
    auth.saveSession({
      id: 7,
      fullName: 'Owner',
      email: 'owner@example.com',
      role: 'CampaignOwner',
      token: 'expired',
      expiresAt: new Date(Date.now() - 60000).toISOString(),
    });
    const harness = await RouterTestingHarness.create();

    await harness.navigateByUrl(targetUrl);

    expect(router.url).toBe(`/login?returnUrl=${encodeURIComponent(targetUrl)}`);
  });
});
