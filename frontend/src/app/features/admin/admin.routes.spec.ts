import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, Routes } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { routes } from '../../app.routes';
import { AuthService } from '../../core/auth/auth.service';
import type { Role } from '../../core/models/role';
import { ADMIN_ROUTES } from './admin.routes';

@Component({
  standalone: true,
  template: '<p>Test Page</p>',
})
class TestPage {}

describe('Admin Live Campaigns route guards', () => {
  let auth: AuthService;
  let router: Router;

  beforeEach(async () => {
    localStorage.removeItem('fundrise_session');

    const adminRoute = routes
      .flatMap((route) => route.children ?? [])
      .find((route) => route.path === 'admin');

    const campaignsRoute = ADMIN_ROUTES.find((route) => route.path === 'campaigns');

    if (!adminRoute || !campaignsRoute) {
      throw new Error('The real admin campaigns route is missing.');
    }

    const testRoutes: Routes = [
      {
        path: 'login',
        component: TestPage,
      },
      {
        path: 'campaigns',
        component: TestPage,
      },
      {
        ...adminRoute,
        loadChildren: undefined,
        children: [
          {
            ...campaignsRoute,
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

  function createSession(role: Role): void {
    auth.saveSession({
      id: 1,
      fullName: 'Test User',
      email: 'test@example.com',
      role,
      token: 'test-jwt-token',
      expiresAt: new Date(Date.now() + 60000).toISOString(),
    });
  }

  it('should redirect guests to login with the correct return URL', async () => {
    const harness = await RouterTestingHarness.create();

    await harness.navigateByUrl('/admin/campaigns');

    expect(router.url).toBe('/login?returnUrl=%2Fadmin%2Fcampaigns');
  });

  it('should deny access to Backers', async () => {
    createSession('Backer');

    const harness = await RouterTestingHarness.create();

    await harness.navigateByUrl('/admin/campaigns');

    expect(router.url).toBe('/campaigns');
  });

  it('should deny access to Campaign Owners', async () => {
    createSession('CampaignOwner');

    const harness = await RouterTestingHarness.create();

    await harness.navigateByUrl('/admin/campaigns');

    expect(router.url).toBe('/campaigns');
  });

  it('should allow Admin users to access Live Campaigns', async () => {
    createSession('Admin');

    const harness = await RouterTestingHarness.create();

    await harness.navigateByUrl('/admin/campaigns');

    expect(router.url).toBe('/admin/campaigns');
  });
});
describe('Admin Jobs route guards', () => {
  let auth: AuthService;
  let router: Router;

  beforeEach(async () => {
    localStorage.removeItem('fundrise_session');

    const adminRoute = routes
      .flatMap((route) => route.children ?? [])
      .find((route) => route.path === 'admin');

    const jobsRoute = ADMIN_ROUTES.find((route) => route.path === 'jobs');

    if (!adminRoute || !jobsRoute) {
      throw new Error('The real admin jobs route is missing.');
    }

    const testRoutes: Routes = [
      { path: 'login', component: TestPage },
      { path: 'campaigns', component: TestPage },
      {
        ...adminRoute,
        loadChildren: undefined,
        children: [
          {
            ...jobsRoute,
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

  function createSession(role: Role): void {
    auth.saveSession({
      id: 1,
      fullName: 'Test User',
      email: 'test@example.com',
      role,
      token: 'test-jwt-token',
      expiresAt: new Date(Date.now() + 60000).toISOString(),
    });
  }

  it('should redirect guests to login with returnUrl=/admin/jobs', async () => {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/admin/jobs');
    expect(router.url).toBe('/login?returnUrl=%2Fadmin%2Fjobs');
  });

  it('should deny Backer and redirect to /campaigns', async () => {
    createSession('Backer');
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/admin/jobs');
    expect(router.url).toBe('/campaigns');
  });

  it('should deny CampaignOwner and redirect to /campaigns', async () => {
    createSession('CampaignOwner');
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/admin/jobs');
    expect(router.url).toBe('/campaigns');
  });

  it('should allow Admin to reach /admin/jobs', async () => {
    createSession('Admin');
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/admin/jobs');
    expect(router.url).toBe('/admin/jobs');
  });
});
