import { EMPTY } from 'rxjs';
import { ProfileService } from '../../features/profile/services/profile.service';

import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';

import { AuthService } from '../../core/auth/auth.service';
import type { Role } from '../../core/models/role';

import { DashboardLayout } from './dashboard-layout';

describe('DashboardLayout', () => {
  let fixture: ComponentFixture<DashboardLayout>;

  const role = signal<Role | null>(null);

  const authMock = {
    role: role.asReadonly(),
    session: () => null,
    userName: () => '',
    isLoggedIn: () => role() !== null,
    token: () => null,
    logout: () => role.set(null),
  };

  beforeEach(async () => {
    role.set(null);

    await TestBed.configureTestingModule({
      imports: [DashboardLayout],
      providers: [
        provideRouter([]),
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

    fixture = TestBed.createComponent(DashboardLayout);

    await fixture.whenStable();
  });

  // Existing dashboard title tests

  it('should display the admin dashboard title', async () => {
    role.set('Admin');

    await fixture.whenStable();

    expect(
      fixture.nativeElement.querySelector('.pageheader-title')
        .textContent
    ).toContain('Admin Dashboard');
  });

  it('should display the campaign owner dashboard title', async () => {
    role.set('CampaignOwner');

    await fixture.whenStable();

    expect(
      fixture.nativeElement.querySelector('.pageheader-title')
        .textContent
    ).toContain('Campaign Owner Dashboard');
  });

  it('should display the default dashboard title without a role', () => {
    expect(
      fixture.nativeElement.querySelector('.pageheader-title')
        .textContent
    ).toContain('FundRise Dashboard');
  });

  // Sidebar interaction tests

  it('should close the sidebar when clicking the overlay', async () => {
    const button: HTMLButtonElement =
      fixture.nativeElement.querySelector(
        '[aria-label="Toggle sidebar"]'
      );

    button.click();

    await fixture.whenStable();

    const overlay: HTMLElement =
      fixture.nativeElement.querySelector('.sidebar-overlay');

    expect(overlay).toBeTruthy();

    expect(button.getAttribute('aria-expanded'))
      .toBe('true');

    overlay.click();

    await fixture.whenStable();

    expect(
      fixture.nativeElement.querySelector('.sidebar-overlay')
    ).toBeNull();

    expect(button.getAttribute('aria-expanded'))
      .toBe('false');
  });

  it('should close the sidebar when Escape is pressed', async () => {
    const button: HTMLButtonElement =
      fixture.nativeElement.querySelector(
        '[aria-label="Toggle sidebar"]'
      );

    button.click();

    await fixture.whenStable();

    expect(button.getAttribute('aria-expanded'))
      .toBe('true');

    document.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'Escape',
        bubbles: true,
      })
    );

    await fixture.whenStable();

    expect(button.getAttribute('aria-expanded'))
      .toBe('false');

    expect(
      fixture.nativeElement.querySelector('.sidebar-overlay')
    ).toBeNull();
  });

  // Responsive behavior tests

  it('should close the mobile sidebar when resizing to desktop', async () => {
    const originalWidth = Object.getOwnPropertyDescriptor(
      window,
      'innerWidth'
    );

    try {
      Object.defineProperty(window, 'innerWidth', {
        configurable: true,
        value: 390,
      });

      window.dispatchEvent(new Event('resize'));

      const button: HTMLButtonElement =
        fixture.nativeElement.querySelector(
          '[aria-label="Toggle sidebar"]'
        );

      button.click();

      await fixture.whenStable();

      expect(button.getAttribute('aria-expanded'))
        .toBe('true');

      Object.defineProperty(window, 'innerWidth', {
        configurable: true,
        value: 1200,
      });

      window.dispatchEvent(new Event('resize'));

      await fixture.whenStable();

      expect(button.getAttribute('aria-expanded'))
        .toBe('false');

      expect(
        fixture.nativeElement.querySelector('.sidebar-overlay')
      ).toBeNull();
    } finally {
      if (originalWidth) {
        Object.defineProperty(
          window,
          'innerWidth',
          originalWidth
        );
      } else {
        Reflect.deleteProperty(window, 'innerWidth');
      }
    }
  });

  it('should keep the sidebar open when resizing within mobile widths', async () => {
    const originalWidth = Object.getOwnPropertyDescriptor(
      window,
      'innerWidth'
    );

    try {
      Object.defineProperty(window, 'innerWidth', {
        configurable: true,
        value: 390,
      });

      window.dispatchEvent(new Event('resize'));

      const button: HTMLButtonElement =
        fixture.nativeElement.querySelector(
          '[aria-label="Toggle sidebar"]'
        );

      button.click();

      await fixture.whenStable();

      expect(button.getAttribute('aria-expanded'))
        .toBe('true');

      Object.defineProperty(window, 'innerWidth', {
        configurable: true,
        value: 768,
      });

      window.dispatchEvent(new Event('resize'));

      await fixture.whenStable();

      expect(button.getAttribute('aria-expanded'))
        .toBe('true');

      expect(
        fixture.nativeElement.querySelector('.sidebar-overlay')
      ).toBeTruthy();
    } finally {
      if (originalWidth) {
        Object.defineProperty(
          window,
          'innerWidth',
          originalWidth
        );
      } else {
        Reflect.deleteProperty(window, 'innerWidth');
      }
    }
  });
});
