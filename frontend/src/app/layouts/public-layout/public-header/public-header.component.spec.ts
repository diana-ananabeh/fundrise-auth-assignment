import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';

import { PublicHeaderComponent } from './public-header.component';
import { AuthService } from '../../../core/auth/auth.service';
import type { Role } from '../../../core/models/role';

describe('PublicHeaderComponent', () => {
  const storageKey = 'fundrise_session';

  let fixture: ComponentFixture<PublicHeaderComponent>;
  let auth: AuthService;
  let httpMock: HttpTestingController;

  function login(role: Role): void {
    auth.saveSession({
      id: 1,
      fullName: 'Test User',
      email: 'test@example.com',
      role,
      token: 'test-token',
      expiresAt: new Date(Date.now() + 3600000).toISOString(),
    });
  }

  function render(): HTMLElement {
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  function linkTexts(root: HTMLElement): string[] {
    return Array.from(root.querySelectorAll('.nav-link')).map((el) => el.textContent?.trim() ?? '');
  }

  beforeEach(() => {
    localStorage.removeItem(storageKey);

    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });

    auth = TestBed.inject(AuthService);
    httpMock = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(PublicHeaderComponent);
  });

  afterEach(() => {
    httpMock.match(() => true);
    TestBed.resetTestingModule();
    localStorage.removeItem(storageKey);
  });

  it('should not contain dead in-page anchors', () => {
    const root = render();

    expect(root.querySelectorAll('a[href^="#"]').length).toBe(0);
    expect(linkTexts(root)).not.toContain('How it works');
  });

  it('should link Home, Campaigns and About to real routes', () => {
    const root = render();
    const href = (text: string) =>
      Array.from(root.querySelectorAll('a.nav-link'))
        .find((a) => a.textContent?.trim() === text)
        ?.getAttribute('href');

    expect(href('Home')).toBe('/');
    expect(href('Campaigns')).toBe('/campaigns');
    expect(href('About')).toBe('/about');
    expect(root.querySelector('a.hw-logo')!.getAttribute('href')).toBe('/');
    expect(root.querySelectorAll('[data-bs-toggle], [data-bs-target]').length).toBe(0);
  });

  it('should show Login and Register inside .navbar-nav.nav-hw for a visitor', () => {
    const root = render();

    const actions = root.querySelectorAll('ul.navbar-nav.nav-hw');
    const texts = linkTexts(root);

    expect(actions.length).toBe(2);
    expect(texts).toContain('Login');
    expect(texts).toContain('Register');

    // Every .nav-link must be inside a .navbar-nav so Bootstrap's
    // --bs-nav-link-* variables are defined for it.
    root.querySelectorAll('.nav-link').forEach((link) => {
      expect(link.closest('.navbar-nav.nav-hw')).not.toBeNull();
    });
  });

  it('should show My pledges and Followed for a Backer, but no dashboard link', () => {
    login('Backer');

    const texts = linkTexts(render());

    expect(texts).toContain('My pledges');
    expect(texts).toContain('Followed');
    expect(texts).toContain('Test User');
    expect(texts).toContain('Logout');
    expect(texts).not.toContain('Dashboard');
    expect(texts).not.toContain('Admin dashboard');
    expect(texts).not.toContain('Login');
  });

  it('should show the owner dashboard for a CampaignOwner', () => {
    login('CampaignOwner');

    const texts = linkTexts(render());

    expect(texts).toContain('My pledges');
    expect(texts).toContain('Dashboard');
    expect(texts).not.toContain('Admin dashboard');
  });

  it('should never show Back/Follow links to an Admin', () => {
    login('Admin');

    const texts = linkTexts(render());

    expect(texts).toContain('Admin dashboard');
    expect(texts).not.toContain('My pledges');
    expect(texts).not.toContain('Followed');
  });

  it('should render Logout as a nav-link button inside .nav-hw and log out on click', () => {
    login('Backer');

    const root = render();
    const logout = Array.from(root.querySelectorAll<HTMLButtonElement>('button.nav-link')).find(
      (b) => b.textContent?.trim() === 'Logout',
    );

    expect(logout).toBeDefined();
    expect(logout!.closest('.nav-hw')).not.toBeNull();

    logout!.click();
    fixture.detectChanges();

    expect(auth.isLoggedIn()).toBe(false);
    expect(linkTexts(root)).toContain('Login');
  });

  it('should keep the notification bell slot only for logged-in users', () => {
    expect(render().querySelector('.bell-slot')).toBeNull();

    login('Backer');

    expect(render().querySelector('.bell-slot')).not.toBeNull();
  });

  it('should toggle the mobile menu with a signal', () => {
    const root = render();
    const menu = root.querySelector('#hwNavMenu')!;
    const toggler = root.querySelector<HTMLButtonElement>('.navbar-toggler')!;

    expect(menu.classList.contains('show')).toBe(false);

    toggler.click();
    fixture.detectChanges();
    expect(menu.classList.contains('show')).toBe(true);
    expect(toggler.getAttribute('aria-expanded')).toBe('true');

    toggler.click();
    fixture.detectChanges();
    expect(menu.classList.contains('show')).toBe(false);
  });

  it('should render a circular initials avatar for a signed-in user without a photo', () => {
    expect(render().querySelector('.nav-user-avatar')).toBeNull();

    login('Backer');
    const root = render();
    const avatar = root.querySelector('.nav-user-avatar');

    expect(avatar).not.toBeNull();
    expect(avatar!.getAttribute('data-initials')).toBe('TU');
    expect(avatar!.querySelector('img')).toBeNull();
  });

  it('should render an avatar image from ProfileService and fall back to initials on error', () => {
    login('CampaignOwner');
    const root = render();

    const req = httpMock.expectOne((r) => r.url.endsWith('/profile'));
    req.flush({
      id: 1,
      fullName: 'Test User',
      email: 'test@example.com',
      phoneNumber: '',
      photoUrl: 'https://example.com',
      role: 'CampaignOwner',
      createdAt: new Date().toISOString(),
    });
    fixture.detectChanges();

    const img = root.querySelector<HTMLImageElement>('.nav-user-avatar img');
    expect(img).not.toBeNull();
    expect(img!.getAttribute('src')).toBe('https://example.com');

    img!.dispatchEvent(new Event('error'));
    fixture.detectChanges();

    expect(root.querySelector('.nav-user-avatar img')).toBeNull();
    expect(root.querySelector('.nav-user-avatar')!.getAttribute('data-initials')).toBe('TU');
  });
});
