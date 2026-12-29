
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { provideRouter, Router } from '@angular/router';

import { AuthService } from '../../../core/auth/auth.service';
import type { Role } from '../../../core/models/role';

import { DashboardSidebarComponent } from './dashboard-sidebar.component';

describe('DashboardSidebarComponent', () => {
  let component: DashboardSidebarComponent;
  let fixture: ComponentFixture<DashboardSidebarComponent>;

  const role = signal<Role | null>(null);

  const authMock = {
    role: role.asReadonly(),
  };

  beforeEach(async () => {
    role.set(null);

    await TestBed.configureTestingModule({
      imports: [DashboardSidebarComponent],
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: authMock,
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(DashboardSidebarComponent);

    component = fixture.componentInstance;

    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should display admin navigation', async () => {
    role.set('Admin');

    await fixture.whenStable();

    const text = fixture.nativeElement.textContent;

    expect(text).toContain('Admin Management');
    expect(text).toContain('Manage Users');
    expect(text).toContain('Campaign Review');
    expect(text).toContain('Categories');
    expect(text).toContain('Audit Log');
    expect(text).not.toContain('My Campaigns');
  });

  it('should display campaign owner navigation', async () => {
    role.set('CampaignOwner');

    await fixture.whenStable();

    const text = fixture.nativeElement.textContent;

    expect(text).toContain('Owner Workspace');
    expect(text).toContain('My Campaigns');
    expect(text).toContain('Create Campaign');
    expect(text).not.toContain('Manage Users');
    expect(text).not.toContain('Audit Log');
  });

  it('should use the admin dashboard link', async () => {
    role.set('Admin');

    await fixture.whenStable();

    const link = fixture.nativeElement.querySelector(
      '#submenu-dashboard a',
    );

    expect(link.getAttribute('href')).toBe('/admin/dashboard');
  });

  it('should use the owner dashboard link', async () => {
    role.set('CampaignOwner');

    await fixture.whenStable();

    const link = fixture.nativeElement.querySelector(
      '#submenu-dashboard a',
    );

    expect(link.getAttribute('href')).toBe('/owner/dashboard');
  });

  it('should hide privileged navigation from backers', async () => {
    role.set('Backer');

    await fixture.whenStable();

    const text = fixture.nativeElement.textContent;

    expect(text).not.toContain('Manage Users');
    expect(text).not.toContain('My Campaigns');
    expect(text).not.toContain('Reports');
    expect(text).not.toContain('Overview');
  });

  it('should hide privileged navigation without a session', () => {
    const text = fixture.nativeElement.textContent;

    expect(text).not.toContain('Manage Users');
    expect(text).not.toContain('My Campaigns');
    expect(text).toContain('Public site');
  });

  it('should update navigation when the role changes', async () => {
    role.set('Admin');

    await fixture.whenStable();

    role.set('CampaignOwner');

    await fixture.whenStable();

    const text = fixture.nativeElement.textContent;

    expect(text).toContain('My Campaigns');
    expect(text).not.toContain('Manage Users');
  });

  it('should render enabled navigation for admins and owners', async () => {
    for (const currentRole of ['Admin', 'CampaignOwner'] as const) {
      role.set(currentRole);

      await fixture.whenStable();

      const disabledLinks = fixture.nativeElement.querySelectorAll(
        '[aria-disabled="true"]',
      );

      expect(disabledLinks.length).toBe(0);
    }

    role.set('Admin');

    await fixture.whenStable();

    const manageUsersLink = fixture.nativeElement.querySelector(
      'a[href="/admin/users"]',
    );

    expect(manageUsersLink).not.toBeNull();
    expect(manageUsersLink.textContent).toContain('Manage Users');
    expect(manageUsersLink.hasAttribute('aria-disabled')).toBe(false);
  });

  it('should apply the active class when the sidebar opens', async () => {
    fixture.componentRef.setInput('sidebarOpen', true);

    await fixture.whenStable();

    const sidebar = fixture.nativeElement.querySelector(
      '#dashboard-sidebar',
    );

    expect(sidebar.classList.contains('active')).toBe(true);
  });

  it('should toggle the dashboard submenu', async () => {
    role.set('Admin');

    await fixture.whenStable();

    const button = fixture.nativeElement.querySelector(
      '[aria-controls="submenu-dashboard"]',
    );

    expect(button.getAttribute('aria-expanded')).toBe('true');

    button.click();

    await fixture.whenStable();

    expect(button.getAttribute('aria-expanded')).toBe('false');
  });

  it('should navigate to the public home page and close the sidebar', async () => {
    const router = TestBed.inject(Router);

    router.resetConfig([
      {
        path: '',
        pathMatch: 'full',
        children: [],
      },
      {
        path: 'owner/dashboard',
        children: [],
      },
    ]);

    await router.navigateByUrl('/owner/dashboard');

    await fixture.whenStable();

    let closed = false;

    component.sidebarClose.subscribe(() => {
      closed = true;
    });

    const link: HTMLAnchorElement =
      fixture.nativeElement.querySelector('a[href="/"]');

    expect(link).not.toBeNull();
    expect(link.textContent).toContain('Public site');

    link.click();

    await fixture.whenStable();

    expect(router.url).toBe('/');
    expect(closed).toBe(true);
  });

  it('should render and activate the Campaigns link and close the sidebar', async () => {
    role.set('Admin');

    const router = TestBed.inject(Router);

    router.resetConfig([
      {
        path: 'admin',
        children: [
          {
            path: 'campaigns',
            children: [],
          },
        ],
      },
    ]);

    await fixture.whenStable();

    const link: HTMLAnchorElement =
      fixture.nativeElement.querySelector(
        'a[href="/admin/campaigns"]',
      );

    expect(link).not.toBeNull();
    expect(link.getAttribute('href')).toBe('/admin/campaigns');
    expect(link.textContent).toContain('Campaigns');
    expect(link.textContent?.trim()).toBe('Campaigns');

    let closed = false;

    component.sidebarClose.subscribe(() => {
      closed = true;
    });

    link.click();

    await fixture.whenStable();

    expect(router.url).toBe('/admin/campaigns');
    expect(link.classList.contains('active')).toBe(true);
    expect(closed).toBe(true);
  });

  it('should hide the Campaigns link from non-admin users', async () => {
    for (const currentRole of ['Backer', 'CampaignOwner', null] as const) {
      role.set(currentRole);

      await fixture.whenStable();

      expect(
        fixture.nativeElement.querySelector(
          'a[href="/admin/campaigns"]',
        ),
      ).toBeNull();
    }
  });

  it('should link My Campaigns to the owner campaigns page for owners', async () => {
    role.set('CampaignOwner');

    await fixture.whenStable();

    const link = fixture.nativeElement.querySelector(
      'a[href="/owner/campaigns"]',
    );

    expect(link).not.toBeNull();
    expect(link.textContent).toContain('My Campaigns');
    expect(link.hasAttribute('aria-disabled')).toBe(false);
  });

  it('should not show the My Campaigns link to admins or backers', async () => {
    for (const currentRole of ['Admin', 'Backer', null] as const) {
      role.set(currentRole);

      await fixture.whenStable();

      expect(
        fixture.nativeElement.querySelector(
          'a[href="/owner/campaigns"]',
        ),
      ).toBeNull();
    }
  });

  it('should display an enabled Create Campaign link for owners', async () => {
    role.set('CampaignOwner');

    await fixture.whenStable();

    const link: HTMLAnchorElement =
      fixture.nativeElement.querySelector(
        'a[href="/owner/campaigns/new"]',
      );

    expect(link).not.toBeNull();
    expect(link.textContent).toContain('Create Campaign');
    expect(link.hasAttribute('aria-disabled')).toBe(false);
    expect(link.classList.contains('disabled')).toBe(false);
  });

  it('should hide Create Campaign from admins, backers and guests', async () => {
    for (const currentRole of ['Admin', 'Backer', null] as const) {
      role.set(currentRole);

      await fixture.whenStable();

      expect(
        fixture.nativeElement.querySelector(
          'a[href="/owner/campaigns/new"]',
        ),
      ).toBeNull();
    }
  });

  it('should navigate to Create Campaign and close the sidebar', async () => {
    role.set('CampaignOwner');

    const router = TestBed.inject(Router);

    router.resetConfig([
      {
        path: 'owner',
        children: [
          {
            path: 'campaigns/new',
            children: [],
          },
        ],
      },
    ]);

    await fixture.whenStable();

    const link: HTMLAnchorElement =
      fixture.nativeElement.querySelector(
        'a[href="/owner/campaigns/new"]',
      );

    expect(link).not.toBeNull();

    let closed = false;

    component.sidebarClose.subscribe(() => {
      closed = true;
    });

    link.click();

    await fixture.whenStable();

    expect(router.url).toBe('/owner/campaigns/new');
    expect(link.classList.contains('active')).toBe(true);
    expect(link.getAttribute('aria-current')).toBe('page');
    expect(closed).toBe(true);

    const myCampaignsLink: HTMLAnchorElement =
      fixture.nativeElement.querySelector(
        'a[href="/owner/campaigns"]',
      );

    expect(myCampaignsLink.classList.contains('active')).toBe(false);
  });

  it('should display an enabled Reports link for admins and owners', async () => {
    for (const currentRole of ['Admin', 'CampaignOwner'] as const) {
      role.set(currentRole);

      await fixture.whenStable();

      const link = fixture.nativeElement.querySelector(
        'a[href="/reports"]',
      );

      expect(link).not.toBeNull();
      expect(link.textContent).toContain('Reports');
      expect(link.hasAttribute('aria-disabled')).toBe(false);
    }
  });

  it('should hide the Reports link from backers and guests', async () => {
    for (const currentRole of ['Backer', null] as const) {
      role.set(currentRole);

      await fixture.whenStable();

      expect(
        fixture.nativeElement.querySelector('a[href="/reports"]'),
      ).toBeNull();
    }
  });

  it('should display the Audit Log link for admins', async () => {
    role.set('Admin');

    await fixture.whenStable();

    const link = fixture.nativeElement.querySelector(
      'a[href="/admin/audit-logs"]',
    );

    expect(link).not.toBeNull();
    expect(link.textContent).toContain('Audit Log');
    expect(link.hasAttribute('aria-disabled')).toBe(false);
  });

  it('should hide the Audit Log link from non-admin users', async () => {
    for (const currentRole of ['Backer', 'CampaignOwner', null] as const) {
      role.set(currentRole);

      await fixture.whenStable();

      expect(
        fixture.nativeElement.querySelector(
          'a[href="/admin/audit-logs"]',
        ),
      ).toBeNull();
    }
  });

  function configureNavigationRoutes(): Router {
    const router = TestBed.inject(Router);

    router.resetConfig([
      {
        path: 'owner',
        children: [
          {
            path: 'dashboard',
            children: [],
          },
          {
            path: 'campaigns',
            pathMatch: 'full',
            children: [],
          },
          {
            path: 'campaigns/new',
            children: [],
          },
          {
            path: 'campaigns/:id/edit',
            children: [],
          },
        ],
      },
      {
        path: 'admin',
        children: [
          {
            path: 'dashboard',
            children: [],
          },
          {
            path: 'users',
            children: [],
          },
          {
            path: 'review',
            children: [],
          },
          {
            path: 'campaigns',
            pathMatch: 'full',
            children: [],
          },
          {
            path: 'campaigns/:id/review',
            children: [],
          },
          {
            path: 'jobs',
            children: [],
          },
          {
            path: 'categories',
            children: [],
          },
          {
            path: 'audit-logs',
            children: [],
          },
        ],
      },
      {
        path: 'reports',
        children: [],
      },
      {
        path: '',
        pathMatch: 'full',
        children: [],
      },
    ]);

    return router;
  }

  function getNavigationLink(href: string): HTMLAnchorElement {
    const link: HTMLAnchorElement | null =
      fixture.nativeElement.querySelector(`a[href="${href}"]`);

    expect(link).not.toBeNull();

    return link!;
  }

  function expectActiveLink(
    href: string,
    ariaCurrent: 'page' | 'location' = 'page',
  ): void {
    const link = getNavigationLink(href);

    expect(link.classList.contains('active')).toBe(true);
    expect(link.getAttribute('aria-current')).toBe(ariaCurrent);

    const activeLinks = fixture.nativeElement.querySelectorAll(
      'a.nav-link.active',
    );

    expect(activeLinks.length).toBe(1);
    expect(activeLinks[0]).toBe(link);
  }

  function expectInactiveLink(href: string): void {
    const link = getNavigationLink(href);

    expect(link.classList.contains('active')).toBe(false);
    expect(link.hasAttribute('aria-current')).toBe(false);
  }

  it('should keep My Campaigns active on an owner edit route', async () => {
    role.set('CampaignOwner');

    const router = configureNavigationRoutes();

    await router.navigateByUrl('/owner/campaigns/6/edit');
    await fixture.whenStable();

    expect(router.url).toBe('/owner/campaigns/6/edit');

    expectActiveLink('/owner/campaigns', 'location');
    expectInactiveLink('/owner/campaigns/new');
    expectInactiveLink('/owner/dashboard');
  });

  it('should maintain a single active owner navigation link', async () => {
    role.set('CampaignOwner');

    const router = configureNavigationRoutes();

    await router.navigateByUrl('/owner/dashboard');
    await fixture.whenStable();

    expectActiveLink('/owner/dashboard');

    await router.navigateByUrl('/owner/campaigns');
    await fixture.whenStable();

    expectActiveLink('/owner/campaigns');
    expectInactiveLink('/owner/dashboard');

    await router.navigateByUrl('/owner/campaigns/new');
    await fixture.whenStable();

    expectActiveLink('/owner/campaigns/new');
    expectInactiveLink('/owner/campaigns');

    await router.navigateByUrl('/owner/campaigns/6/edit');
    await fixture.whenStable();

    expectActiveLink('/owner/campaigns', 'location');
    expectInactiveLink('/owner/campaigns/new');

    await router.navigateByUrl('/reports');
    await fixture.whenStable();

    expectActiveLink('/reports');
    expectInactiveLink('/owner/campaigns');
  });

  it('should activate Campaign Review on individual review routes', async () => {
    role.set('Admin');

    const router = configureNavigationRoutes();

    await router.navigateByUrl('/admin/review');
    await fixture.whenStable();

    expectActiveLink('/admin/review');
    expectInactiveLink('/admin/campaigns');

    await router.navigateByUrl('/admin/campaigns/6/review');
    await fixture.whenStable();

    expect(router.url).toBe('/admin/campaigns/6/review');

    expectActiveLink('/admin/review', 'location');
    expectInactiveLink('/admin/campaigns');

    await router.navigateByUrl('/admin/campaigns');
    await fixture.whenStable();

    expectActiveLink('/admin/campaigns');
    expectInactiveLink('/admin/review');
  });

  it('should ignore query parameters and fragments when matching active links', async () => {
    role.set('Admin');

    const router = configureNavigationRoutes();

    await router.navigateByUrl(
      '/admin/users?page=2&search=demo#results',
    );
    await fixture.whenStable();

    expectActiveLink('/admin/users');

    await router.navigateByUrl(
      '/admin/campaigns?status=Live#campaign-list',
    );
    await fixture.whenStable();

    expectActiveLink('/admin/campaigns');

    await router.navigateByUrl(
      '/admin/campaigns/6/review?source=queue#details',
    );
    await fixture.whenStable();

    expectActiveLink('/admin/review', 'location');
    expectInactiveLink('/admin/campaigns');
  });

  it('should initialize the active link from an existing nested route', async () => {
    role.set('CampaignOwner');

    const router = configureNavigationRoutes();

    fixture.destroy();

    await router.navigateByUrl('/owner/campaigns/6/edit');

    fixture = TestBed.createComponent(
      DashboardSidebarComponent,
    );

    component = fixture.componentInstance;

    await fixture.whenStable();

    expectActiveLink('/owner/campaigns', 'location');
    expectInactiveLink('/owner/campaigns/new');
  });

  it('should emit sidebarClose when Escape is pressed while open', async () => {
    role.set('CampaignOwner');

    fixture.componentRef.setInput('sidebarOpen', true);

    await fixture.whenStable();

    let closeCount = 0;

    component.sidebarClose.subscribe(() => {
      closeCount++;
    });

    const link = getNavigationLink('/owner/campaigns/new');

    link.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'Escape',
        bubbles: true,
        cancelable: true,
      }),
    );

    await fixture.whenStable();

    expect(closeCount).toBe(1);
  });

  it('should not emit sidebarClose when Escape is pressed while closed', async () => {
    role.set('Admin');

    fixture.componentRef.setInput('sidebarOpen', false);

    await fixture.whenStable();

    let closeCount = 0;

    component.sidebarClose.subscribe(() => {
      closeCount++;
    });

    const sidebar = fixture.nativeElement.querySelector(
      '#dashboard-sidebar',
    );

    sidebar.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'Escape',
        bubbles: true,
        cancelable: true,
      }),
    );

    await fixture.whenStable();

    expect(closeCount).toBe(0);
  });

  it('should close the sidebar after successful link navigation', async () => {
    role.set('CampaignOwner');

    const router = configureNavigationRoutes();

    fixture.componentRef.setInput('sidebarOpen', true);

    await fixture.whenStable();

    const sidebar = fixture.nativeElement.querySelector(
      '#dashboard-sidebar',
    );

    expect(sidebar.classList.contains('active')).toBe(true);

    let closeCount = 0;

    component.sidebarClose.subscribe(() => {
      closeCount++;

      // Simulate the dashboard layout responding to the close event.
      fixture.componentRef.setInput('sidebarOpen', false);
    });

    const link = getNavigationLink('/owner/campaigns/new');

    link.click();

    await fixture.whenStable();

    expect(router.url).toBe('/owner/campaigns/new');
    expect(closeCount).toBe(1);
    expect(sidebar.classList.contains('active')).toBe(false);

    expectActiveLink('/owner/campaigns/new');
    expectInactiveLink('/owner/campaigns');
  });

});
