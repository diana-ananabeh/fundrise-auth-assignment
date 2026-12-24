import { DOCUMENT } from '@angular/common';
import { Injectable, effect, inject, signal } from '@angular/core';
import { COMMON_EN, COMMON_AR } from './translations/common';
import { HOME_EN, HOME_AR } from './translations/home';
import { PUBLIC_EN, PUBLIC_AR } from './translations/public-pages';
import { DASHBOARD_EN, DASHBOARD_AR } from './translations/dashboard';
import {
  ADMIN_CAMPAIGNS_EN,
  ADMIN_CAMPAIGNS_AR,
} from './translations/admin-campaigns';
import {
  ADMIN_REVIEW_EN,
  ADMIN_REVIEW_AR,
} from './translations/admin-review';

export type AppLang = 'en' | 'ar';

const TRANSLATIONS: Record<AppLang, Record<string, string>> = {
  en: {
    ...COMMON_EN,
    ...HOME_EN,
    ...PUBLIC_EN,
    ...DASHBOARD_EN,
    ...ADMIN_CAMPAIGNS_EN,
    ...ADMIN_REVIEW_EN,
  },
  ar: {
    ...COMMON_AR,
    ...HOME_AR,
    ...PUBLIC_AR,
    ...DASHBOARD_AR,
    ...ADMIN_CAMPAIGNS_AR,
    ...ADMIN_REVIEW_AR,
  },
};

@Injectable({ providedIn: 'root' })
export class LanguageService {
  private readonly doc = inject(DOCUMENT);

  readonly lang = signal<AppLang>(this.readInitialLang());

  constructor() {
    effect(() => {
      const current = this.lang();

      this.doc.documentElement.lang = current;
      this.doc.documentElement.dir =
        current === 'ar' ? 'rtl' : 'ltr';

      try {
        localStorage.setItem('fundrise_lang', current);
      } catch {
        // Ignore storage errors in restricted environments
      }
    });
  }

  toggle(): void {
    this.lang.update((l) => (l === 'en' ? 'ar' : 'en'));
  }

  t(key: string): string {
    return TRANSLATIONS[this.lang()][key] ?? key;
  }

  /**
   * Localizes known category names without changing
   * the original category data or category ID.
   *
   * Unknown categories retain their original names.
   */
  categoryLabel(name: string): string {
    const key = `public.category.${name.trim().toLowerCase()}`;
    const label = this.t(key);

    return label === key ? name : label;
  }

  private readInitialLang(): AppLang {
    try {
      return localStorage.getItem('fundrise_lang') === 'ar'
        ? 'ar'
        : 'en';
    } catch {
      return 'en';
    }
  }
}
