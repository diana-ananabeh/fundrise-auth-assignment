
import { describe, it, expect, beforeEach } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { DOCUMENT } from '@angular/common';
import { LanguageService } from '../language.service';
import { COMMON_EN, COMMON_AR } from './common';
import { HOME_EN, HOME_AR } from './home';
import { PUBLIC_EN, PUBLIC_AR } from './public-pages';
import { DASHBOARD_EN, DASHBOARD_AR } from './dashboard';
import { ADMIN_CAMPAIGNS_EN, ADMIN_CAMPAIGNS_AR } from './admin-campaigns';
import { ADMIN_REVIEW_EN, ADMIN_REVIEW_AR } from './admin-review';

const modules = [
  { name: 'common', en: COMMON_EN, ar: COMMON_AR },
  { name: 'home', en: HOME_EN, ar: HOME_AR },
  { name: 'public-pages', en: PUBLIC_EN, ar: PUBLIC_AR },
  { name: 'dashboard', en: DASHBOARD_EN, ar: DASHBOARD_AR },
  { name: 'admin-campaigns', en: ADMIN_CAMPAIGNS_EN, ar: ADMIN_CAMPAIGNS_AR },
  { name: 'admin-review', en: ADMIN_REVIEW_EN, ar: ADMIN_REVIEW_AR },
] as const;

describe('i18n translation modules', () => {
  it('EN/AR key parity for every module', () => {
    for (const mod of modules) {
      expect(Object.keys(mod.en).sort()).toEqual(
        Object.keys(mod.ar).sort(),
      );
    }
  });

  it('no duplicate keys across modules', () => {
    const seen = new Map<string, string>();

    for (const mod of modules) {
      for (const key of Object.keys(mod.en)) {
        expect(seen.has(key)).toBe(false);
        seen.set(key, mod.name);
      }
    }
  });

  it('preserves all original translation keys', () => {
    const requiredKeys = [
      'campaigns',
      'myPledges',
      'followed',
      'dashboard',
      'adminDashboard',
      'login',
      'register',
      'logout',
      'heroBadge',
      'heroTitle',
      'heroSubtitle',
      'exploreCampaigns',
      'campaignsLive',
      'donateNow',
      'totalCampaigns',
      'totalBackers',
      'avgFunded',
      'fundsRaised',
      'viewCampaign',
      'live',
      'featuredCampaign',
      'howItWorks',
      'step1Title',
      'step1Desc',
      'step2Title',
      'step2Desc',
      'step3Title',
      'step3Desc',
      'daysLeft',
      'ended',
      'verified',
      'all',
      'backers',
      'raised',
      'of',
      'homeCategories',
      'endingSoonTitle',
      'mostFundedTitle',
      'loading',
      'pleaseWait',
      'retry',
      'statsError',
      'categoriesErrorTitle',
      'campaignsErrorTitle',
      'checkConnection',
      'noCategories',
      'noLive',
      'noEndingSoon',
      'noMostFunded',
      'checkBack',
      'ctaTitle',
      'ctaSubtitle',
    ];

    const enKeys = modules.flatMap(mod => Object.keys(mod.en));
    const arKeys = modules.flatMap(mod => Object.keys(mod.ar));

    expect(enKeys).toEqual(expect.arrayContaining(requiredKeys));
    expect(arKeys).toEqual(expect.arrayContaining(requiredKeys));
  });
});

describe('LanguageService', () => {
  let service: LanguageService;
  let doc: Document;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [LanguageService],
    });

    service = TestBed.inject(LanguageService);
    doc = TestBed.inject(DOCUMENT);

    service.lang.set('en');
    TestBed.flushEffects();
  });

  it('resolves translation keys from all modules in both en and ar', () => {
    for (const lang of ['en', 'ar'] as const) {
      service.lang.set(lang);
      TestBed.flushEffects();

      for (const mod of modules) {
        for (const [key, value] of Object.entries(mod[lang])) {
          expect(service.t(key)).toBe(value);
        }
      }
    }
  });

  it('toggles lang and dir identically', () => {
    service.lang.set('en');
    TestBed.flushEffects();

    expect(service.lang()).toBe('en');
    expect(doc.documentElement.lang).toBe('en');
    expect(doc.documentElement.dir).toBe('ltr');

    service.toggle();
    TestBed.flushEffects();

    expect(service.lang()).toBe('ar');
    expect(doc.documentElement.lang).toBe('ar');
    expect(doc.documentElement.dir).toBe('rtl');

    service.toggle();
    TestBed.flushEffects();

    expect(service.lang()).toBe('en');
    expect(doc.documentElement.lang).toBe('en');
    expect(doc.documentElement.dir).toBe('ltr');
  });
});
