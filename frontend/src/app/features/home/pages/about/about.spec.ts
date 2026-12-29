import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { LanguageService } from '../../../../core/i18n/language.service';
import { AboutPage } from './about';

describe('AboutPage', () => {
  let fixture: ComponentFixture<AboutPage>;
  let root: HTMLElement;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    fixture = TestBed.createComponent(AboutPage);
    fixture.detectChanges();
    root = fixture.nativeElement as HTMLElement;
  });

  afterEach(() => localStorage.clear());

  it('explains the purpose and the crowdfunding workflow', () => {
    expect(root.querySelector('h1')!.textContent).toContain('About FundRise');
    expect(root.querySelector('app-hw-how-it-works')).not.toBeNull();
  });

  it('links to Explore and Register without dead anchors', () => {
    const hrefs = Array.from(root.querySelectorAll('a')).map((a) => a.getAttribute('href'));

    expect(hrefs).toContain('/campaigns');
    expect(hrefs).toContain('/register');
    expect(hrefs.some((h) => h?.startsWith('#'))).toBe(false);
  });

  it('renders the four verification pillars and Group 04 team cards', () => {
    expect(root.querySelectorAll('.why-card').length).toBe(4);
    expect(root.querySelectorAll('.vol-card').length).toBe(5);
    expect(root.textContent).toContain('Omar Salah');
  });

  it('renders Arabic copy when the language changes', () => {
    TestBed.inject(LanguageService).toggle();
    fixture.detectChanges();

    expect(root.querySelector('h1')!.textContent).toContain('عن FundRise');
    expect(root.textContent).toContain('عمر صلاح');
  });
});
