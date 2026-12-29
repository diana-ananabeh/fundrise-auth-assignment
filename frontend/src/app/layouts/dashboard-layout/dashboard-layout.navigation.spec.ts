import { EMPTY } from 'rxjs';
import { ProfileService } from '../../features/profile/services/profile.service';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, type Routes } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';

import { AuthService } from '../../core/auth/auth.service';
import type { Role } from '../../core/models/role';

import { ADMIN_ROUTES } from '../../features/admin/admin.routes';
import { OWNER_ROUTES } from '../../features/owner/owner.routes';
import { REPORTS_ROUTES } from '../../features/reports/reports.routes';

import { DashboardLayout } from './dashboard-layout';

@Component({
  standalone: true,
  template: '<p>Test page content</p>',
})
class TestDashboardPage {}

describe('DashboardLayout navigation', () => {
  const role = signal<Role | null>('Admin');

  const authMock = {
    role: role.asReadonly(),
    session: () => null,
    userName: () => '',
    isLoggedIn: () => role() !== null,
    token: () => null,
    logout: () => role.set(null),
  };

  function createTestRoutes(routes: Routes): Routes {
    return routes.map((route) => ({
      ...route,
      loadComponent: undefined,
      component: TestDashboardPage,
    }));
  }

  beforeEach(async () => {
    role.set('Admin');

    const routes: Routes = [
      {
        path: '',
        component: DashboardLayout,
        children: [
          {
            path: 'admin',
            children: createTestRoutes(ADMIN_ROUTES),
          },
          {
            path: 'owner',
            children: createTestRoutes(OWNER_ROUTES),
          },
          {
            path: 'reports',
            children: createTestRoutes(REPORTS_ROUTES),
          },
        ],
      },
    ];

    await TestBed.configureTestingModule({
      imports: [DashboardLayout],
      providers: [
        provideRouter(routes),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: ProfileService,
          useValue: { photoUrl: signal(null), getProfile: () => EMPTY, clearCachedPhoto: () => undefined },
        },
        {
          provide: AuthService,
          useValue: authMock,
        },
      ],
    }).compileComponents();
  });

  function expectTitle(harness: RouterTestingHarness, title: string): void {
    const heading = harness.routeNativeElement?.querySelector('.pageheader-title');

    expect(heading?.textContent?.trim()).toBe(title);
  }

  function expectBreadcrumb(harness: RouterTestingHarness, labels: string[]): void {
    const items = Array.from(
      harness.routeNativeElement?.querySelectorAll('.breadcrumb-item') ?? [],
    );

    expect(items.map((item) => item.textContent?.trim())).toEqual(labels);

    expect(items[items.length - 1]?.getAttribute('aria-current')).toBe('page');
  }

  it('should display the Admin Dashboard without duplicate breadcrumbs', async () => {
    const harness = await RouterTestingHarness.create('/admin/dashboard');

    expectTitle(harness, 'Admin Dashboard');
    expectBreadcrumb(harness, ['Dashboard']);
  });

  it('should display Manage Users on direct navigation', async () => {
    const harness = await RouterTestingHarness.create('/admin/users');

    expectTitle(harness, 'Manage Users');
    expectBreadcrumb(harness, ['Dashboard', 'Manage Users']);
  });

  it('should update the title and breadcrumb when navigating between Admin pages', async () => {
    const harness = await RouterTestingHarness.create('/admin/users');

    await harness.navigateByUrl('/admin/campaigns');

    expectTitle(harness, 'Campaigns');
    expectBreadcrumb(harness, ['Dashboard', 'Campaigns']);
  });

  it('should display metadata for a parameterized campaign review route', async () => {
    const harness = await RouterTestingHarness.create('/admin/campaigns/5/review');

    expectTitle(harness, 'Campaign Review');
    expectBreadcrumb(harness, ['Dashboard', 'Campaign Review']);
  });

  it('should display the Campaign Owner Dashboard correctly', async () => {
    role.set('CampaignOwner');

    const harness = await RouterTestingHarness.create('/owner/dashboard');

    expectTitle(harness, 'Campaign Owner Dashboard');
    expectBreadcrumb(harness, ['Dashboard']);
  });

  it('should update Owner page metadata during navigation', async () => {
    role.set('CampaignOwner');

    const harness = await RouterTestingHarness.create('/owner/campaigns');

    expectTitle(harness, 'My Campaigns');
    expectBreadcrumb(harness, ['Dashboard', 'My Campaigns']);

    await harness.navigateByUrl('/owner/campaigns/new');

    expectTitle(harness, 'Create Campaign');
    expectBreadcrumb(harness, ['Dashboard', 'Create Campaign']);
  });

  it('should display the Edit Campaign metadata on direct navigation', async () => {
    role.set('CampaignOwner');

    const harness = await RouterTestingHarness.create('/owner/campaigns/5/edit');

    expectTitle(harness, 'Edit Campaign');
    expectBreadcrumb(harness, ['Dashboard', 'Edit Campaign']);
  });

  it('should display Financial Reports with the Admin Dashboard link', async () => {
    const harness = await RouterTestingHarness.create('/reports');

    expectTitle(harness, 'Financial Reports');
    expectBreadcrumb(harness, ['Dashboard', 'Reports']);

    const link = harness.routeNativeElement?.querySelector('.breadcrumb a');

    expect(link?.getAttribute('href')).toBe('/admin/dashboard');
  });

  it('should use the Owner Dashboard link for Owner reports', async () => {
    role.set('CampaignOwner');

    const harness = await RouterTestingHarness.create('/reports');

    expectTitle(harness, 'Financial Reports');
    expectBreadcrumb(harness, ['Dashboard', 'Reports']);

    const link = harness.routeNativeElement?.querySelector('.breadcrumb a');

    expect(link?.getAttribute('href')).toBe('/owner/dashboard');
  });

  it('should remove the temporary dashboard welcome text', async () => {
    const harness = await RouterTestingHarness.create('/admin/dashboard');

    expect(harness.routeNativeElement?.textContent).not.toContain(
      'Welcome to the FundRise management dashboard.',
    );
  });
});
