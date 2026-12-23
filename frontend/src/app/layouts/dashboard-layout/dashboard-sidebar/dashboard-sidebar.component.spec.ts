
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

    expect(text).toContain('Admin Menu');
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

    expect(text).toContain('Owner Menu');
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
});
