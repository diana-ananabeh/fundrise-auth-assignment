
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';

import { AuthService } from '../../../core/auth/auth.service';
import type { LoginResponse } from '../../../core/models/auth.models';

import { DashboardHeaderComponent } from './dashboard-header.component';

describe('DashboardHeaderComponent', () => {
  let component: DashboardHeaderComponent;
  let fixture: ComponentFixture<DashboardHeaderComponent>;

  const adminSession: LoginResponse = {
    id: 1,
    fullName: 'FundRise Admin',
    email: 'admin@fundrise.local',
    role: 'Admin',
    token: 'test-token',
    expiresAt: '2099-01-01T00:00:00Z',
  };

  const session = signal<LoginResponse | null>(null);

  const authMock = {
    session: session.asReadonly(),
    isLoggedIn: () => session() !== null,
    userName: () => session()?.fullName ?? '',
    role: () => session()?.role ?? null,
    token: () => session()?.token ?? null,
    logout: () => session.set(null),
  };

  beforeEach(async () => {
    session.set(null);

    await TestBed.configureTestingModule({
      imports: [DashboardHeaderComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: AuthService,
          useValue: authMock,
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(DashboardHeaderComponent);
    component = fixture.componentInstance;

    await fixture.whenStable();
  });

  // Existing tests

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should display the authenticated admin name', async () => {
    session.set(adminSession);

    await fixture.whenStable();

    expect(fixture.nativeElement.textContent)
      .toContain('FundRise Admin');
  });

  it('should display the authenticated user email', async () => {
    session.set(adminSession);

    await fixture.whenStable();

    expect(fixture.nativeElement.textContent)
      .toContain('admin@fundrise.local');
  });

  it('should display the admin role', async () => {
    session.set(adminSession);

    await fixture.whenStable();

    const badge = fixture.nativeElement.querySelector(
      '#dashboard-user-menu .badge'
    );

    expect(badge.textContent).toContain('Admin');
  });

  it('should display the campaign owner role', async () => {
    session.set({
      ...adminSession,
      id: 2,
      fullName: 'Demo Campaign Owner',
      role: 'CampaignOwner',
    });

    await fixture.whenStable();

    expect(fixture.nativeElement.textContent)
      .toContain('Campaign Owner');
  });

  it('should display fallback information without a session', () => {
    expect(fixture.nativeElement.textContent)
      .toContain('Dashboard User');
  });

  it('should remove authenticated information when the session ends', async () => {
    session.set(adminSession);

    await fixture.whenStable();

    session.set(null);

    await fixture.whenStable();

    expect(fixture.nativeElement.textContent)
      .not.toContain('admin@fundrise.local');

    expect(fixture.nativeElement.textContent)
      .toContain('Dashboard User');
  });

  // Dropdown interaction and accessibility tests

  it('should close the user menu when clicking outside', async () => {
    const button: HTMLButtonElement =
      fixture.nativeElement.querySelector(
        '[aria-label="User menu"]'
      );

    const menu: HTMLElement =
      fixture.nativeElement.querySelector(
        '#dashboard-user-menu'
      );

    button.click();

    await fixture.whenStable();

    expect(menu.classList.contains('show')).toBe(true);

    expect(button.getAttribute('aria-expanded'))
      .toBe('true');

    document.body.click();

    await fixture.whenStable();

    expect(menu.classList.contains('show')).toBe(false);

    expect(button.getAttribute('aria-expanded'))
      .toBe('false');
  });

  it('should keep the user menu open when clicking inside it', async () => {
    const button: HTMLButtonElement =
      fixture.nativeElement.querySelector(
        '[aria-label="User menu"]'
      );

    const menu: HTMLElement =
      fixture.nativeElement.querySelector(
        '#dashboard-user-menu'
      );

    button.click();

    await fixture.whenStable();

    menu.querySelector('h6')!.click();

    await fixture.whenStable();

    expect(menu.classList.contains('show')).toBe(true);

    expect(button.getAttribute('aria-expanded'))
      .toBe('true');
  });

  it('should close the user menu when Escape is pressed', async () => {
    const button: HTMLButtonElement =
      fixture.nativeElement.querySelector(
        '[aria-label="User menu"]'
      );

    const menu: HTMLElement =
      fixture.nativeElement.querySelector(
        '#dashboard-user-menu'
      );

    button.click();

    await fixture.whenStable();

    expect(menu.classList.contains('show')).toBe(true);

    document.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'Escape',
        bubbles: true,
      })
    );

    await fixture.whenStable();

    expect(menu.classList.contains('show')).toBe(false);

    expect(button.getAttribute('aria-expanded'))
      .toBe('false');
  });
});
