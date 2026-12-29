import { EMPTY } from 'rxjs';
import { ProfileService } from '../../features/profile/services/profile.service';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, type Routes } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { AuthService } from '../../core/auth/auth.service';
import { LanguageService } from '../../core/i18n/language.service';
import type { Role } from '../../core/models/role';

import { ADMIN_ROUTES } from '../../features/admin/admin.routes';
import { OWNER_ROUTES } from '../../features/owner/owner.routes';
import { REPORTS_ROUTES } from '../../features/reports/reports.routes';

import { DashboardLayout } from './dashboard-layout';

@Component({
  standalone: true,
  template: '<p>Test content</p>',
})
class TestDashboardPage {}

describe('Dashboard localization', () => {
  const role = signal<Role | null>('Admin');

  let i18n: LanguageService;
  let savedLanguage: string | null;
  let originalLang: string;
  let originalDir: string;

  const authMock = {
    role: role.asReadonly(),
    session: () => null,
    userName: () => '',
    isLoggedIn: () => role() !== null,
    token: () => null,
    logout: () => role.set(null),
  };

  function testRoutes(routes: Routes): Routes {
    return routes.map((route) => ({
      ...route,
      loadComponent: undefined,
      component: TestDashboardPage,
    }));
  }

  function heading(harness: RouterTestingHarness): string {
    return (
      harness.routeNativeElement
        ?.querySelector('.pageheader-title')
        ?.textContent?.trim() ?? ''
    );
  }

  function breadcrumbs(harness: RouterTestingHarness): string[] {
    const items =
      harness.routeNativeElement
        ?.querySelectorAll('.breadcrumb-item') ?? [];

    return Array.from(items).map(
      (item) => item.textContent?.trim() ?? '',
    );
  }

  async function render(harness: RouterTestingHarness): Promise<void> {
    harness.detectChanges();
    await harness.fixture.whenStable();
    harness.detectChanges();
  }

  beforeEach(async () => {
    savedLanguage = localStorage.getItem('fundrise_lang');
    originalLang = document.documentElement.lang;
    originalDir = document.documentElement.dir;

    localStorage.setItem('fundrise_lang', 'en');
    role.set('Admin');

    await TestBed.configureTestingModule({
      imports: [DashboardLayout],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: ProfileService,
          useValue: { photoUrl: signal(null), getProfile: () => EMPTY, clearCachedPhoto: () => undefined },
        },
        provideRouter([
          {
            path: '',
            component: DashboardLayout,
            children: [
              {
                path: 'admin',
                children: testRoutes(ADMIN_ROUTES),
              },
              {
                path: 'owner',
                children: testRoutes(OWNER_ROUTES),
              },
              {
                path: 'reports',
                children: testRoutes(REPORTS_ROUTES),
              },
            ],
          },
        ]),
        {
          provide: AuthService,
          useValue: authMock,
        },
      ],
    }).compileComponents();

    i18n = TestBed.inject(LanguageService);
    i18n.lang.set('en');
  });

  afterEach(() => {
    TestBed.resetTestingModule();

    if (savedLanguage === null) {
      localStorage.removeItem('fundrise_lang');
    } else {
      localStorage.setItem('fundrise_lang', savedLanguage);
    }

    document.documentElement.lang = originalLang;
    document.documentElement.dir = originalDir;
  });

  it('switches the Admin shell to Arabic and back using the header button', async () => {
    const harness =
      await RouterTestingHarness.create('/admin/users');

    await render(harness);

    expect(heading(harness)).toBe('Manage Users');
    expect(breadcrumbs(harness)).toEqual([
      'Dashboard',
      'Manage Users',
    ]);

    const toggle =
      harness.routeNativeElement?.querySelector<HTMLButtonElement>(
        '[data-testid="dashboard-language-toggle"]',
      );

    expect(toggle).toBeTruthy();

    toggle!.click();
    await render(harness);

    expect(heading(harness)).toBe('إدارة المستخدمين');
    expect(breadcrumbs(harness)).toEqual([
      'لوحة التحكم',
      'إدارة المستخدمين',
    ]);

    const usersLink =
      harness.routeNativeElement?.querySelector(
        '#dashboard-sidebar a[href="/admin/users"]',
      );

    expect(usersLink?.textContent).toContain('إدارة المستخدمين');
    expect(usersLink?.getAttribute('aria-current')).toBe('page');

    expect(document.documentElement.lang).toBe('ar');
    expect(document.documentElement.dir).toBe('rtl');
    expect(localStorage.getItem('fundrise_lang')).toBe('ar');

    toggle!.click();
    await render(harness);

    expect(heading(harness)).toBe('Manage Users');
    expect(breadcrumbs(harness)).toEqual([
      'Dashboard',
      'Manage Users',
    ]);
    expect(document.documentElement.dir).toBe('ltr');
  });

  it('keeps Arabic translations when navigating between Owner pages', async () => {
    role.set('CampaignOwner');
    i18n.lang.set('ar');

    const harness =
      await RouterTestingHarness.create('/owner/dashboard');

    await render(harness);

    expect(heading(harness)).toBe('لوحة تحكم صاحب الحملة');
    expect(breadcrumbs(harness)).toEqual(['لوحة التحكم']);

    await harness.navigateByUrl('/owner/campaigns/new');
    await render(harness);

    expect(heading(harness)).toBe('إنشاء حملة');
    expect(breadcrumbs(harness)).toEqual([
      'لوحة التحكم',
      'إنشاء حملة',
    ]);

    const createLink =
      harness.routeNativeElement?.querySelector(
        '#dashboard-sidebar a[href="/owner/campaigns/new"]',
      );

    expect(createLink?.textContent).toContain('إنشاء حملة');
    expect(createLink?.getAttribute('aria-current')).toBe('page');

    await harness.navigateByUrl('/owner/campaigns/5/edit');
    await render(harness);

    expect(heading(harness)).toBe('تعديل الحملة');
    expect(breadcrumbs(harness)).toEqual([
      'لوحة التحكم',
      'تعديل الحملة',
    ]);
  });

  it('translates Reports while preserving the Owner dashboard destination', async () => {
    role.set('CampaignOwner');
    i18n.lang.set('ar');

    const harness =
      await RouterTestingHarness.create('/reports');

    await render(harness);

    expect(heading(harness)).toBe('التقارير المالية');
    expect(breadcrumbs(harness)).toEqual([
      'لوحة التحكم',
      'التقارير',
    ]);

    const dashboardLink =
      harness.routeNativeElement?.querySelector('.breadcrumb a');

    expect(dashboardLink?.getAttribute('href')).toBe(
      '/owner/dashboard',
    );

    const navigation =
      harness.routeNativeElement?.querySelector(
        '.page-breadcrumb nav',
      );

    expect(navigation?.getAttribute('aria-label')).toBe(
      'مسار التنقّل',
    );
  });
});