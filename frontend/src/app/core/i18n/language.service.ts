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
import {
  ADMIN_USERS_EN,
  ADMIN_USERS_AR,
} from './translations/admin-users';
import {
  ADMIN_CATEGORIES_EN,
  ADMIN_CATEGORIES_AR,
} from './translations/admin-categories';
import {
  ADMIN_AUDIT_EN,
  ADMIN_AUDIT_AR,
} from './translations/admin-audit';
import {
  PAGINATION_EN,
  PAGINATION_AR,
} from './translations/pagination';
import {
  ADMIN_JOBS_EN,
  ADMIN_JOBS_AR,
} from './translations/admin-jobs';
import {
  ADMIN_CAMPAIGN_LIST_EN,
  ADMIN_CAMPAIGN_LIST_AR,
} from './translations/admin-campaign-list';
import {
  SHARED_UI_EN,
  SHARED_UI_AR,
} from './translations/shared-ui';
import {
  ADMIN_REVIEW_QUEUE_EN,
  ADMIN_REVIEW_QUEUE_AR,
} from './translations/admin-review-queue';
import {
  ADMIN_METRICS_EN,
  ADMIN_METRICS_AR,
} from './translations/admin-metrics';
import {
  REPORTS_EN,
  REPORTS_AR,
} from './translations/reports';
import {
  OWNER_METRICS_EN,
  OWNER_METRICS_AR,
} from './translations/owner-metrics';
import {
  OWNER_CAMPAIGNS_EN,
  OWNER_CAMPAIGNS_AR,
} from './translations/owner-campaigns';
import {
  OWNER_FORM_EN,
  OWNER_FORM_AR,
} from './translations/owner-form';
import {
  OWNER_REWARDS_EN,
  OWNER_REWARDS_AR,
} from './translations/owner-rewards';

export type AppLang = 'en' | 'ar';

const TRANSLATIONS: Record<AppLang, Record<string, string>> = {
  en: {
    ...COMMON_EN,
    ...HOME_EN,
    ...PUBLIC_EN,
    ...DASHBOARD_EN,
    ...ADMIN_CAMPAIGNS_EN,
    ...ADMIN_REVIEW_EN,
    ...ADMIN_USERS_EN,
    ...ADMIN_CATEGORIES_EN,
    ...ADMIN_AUDIT_EN,
    ...PAGINATION_EN,
    ...ADMIN_JOBS_EN,
    ...ADMIN_CAMPAIGN_LIST_EN,
    ...SHARED_UI_EN,
    ...ADMIN_REVIEW_QUEUE_EN,
    ...ADMIN_METRICS_EN,
    ...REPORTS_EN,
    ...OWNER_METRICS_EN,
    ...OWNER_CAMPAIGNS_EN,
    ...OWNER_FORM_EN,
    ...OWNER_REWARDS_EN,
  },
  ar: {
    ...COMMON_AR,
    ...HOME_AR,
    ...PUBLIC_AR,
    ...DASHBOARD_AR,
    ...ADMIN_CAMPAIGNS_AR,
    ...ADMIN_REVIEW_AR,
    ...ADMIN_USERS_AR,
    ...ADMIN_CATEGORIES_AR,
    ...ADMIN_AUDIT_AR,
    ...PAGINATION_AR,
    ...ADMIN_JOBS_AR,
    ...ADMIN_CAMPAIGN_LIST_AR,
    ...SHARED_UI_AR,
    ...ADMIN_REVIEW_QUEUE_AR,
    ...ADMIN_METRICS_AR,
    ...REPORTS_AR,
    ...OWNER_METRICS_AR,
    ...OWNER_CAMPAIGNS_AR,
    ...OWNER_FORM_AR,
    ...OWNER_REWARDS_AR,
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
      this.doc.documentElement.dir = current === 'ar' ? 'rtl' : 'ltr';

      try {
        localStorage.setItem('fundrise_lang', current);
      } catch {
        // Storage may be unavailable in restricted environments.
      }
    });
  }

  toggle(): void {
    this.lang.update((current) => current === 'en' ? 'ar' : 'en');
  }

  t(key: string): string {
    return TRANSLATIONS[this.lang()][key] ?? key;
  }

  format(
    key: string,
    values: Record<string, string | number>,
  ): string {
    return this.t(key).replace(
      /\{(\w+)\}/g,
      (placeholder: string, name: string) =>
        Object.prototype.hasOwnProperty.call(values, name)
          ? String(values[name])
          : placeholder,
    );
  }

  categoryLabel(name: string): string {
    const key = `public.category.${name.trim().toLowerCase()}`;
    const label = this.t(key);

    return label === key ? name : label;
  }

  private readInitialLang(): AppLang {
    try {
      return localStorage.getItem('fundrise_lang') === 'ar' ? 'ar' : 'en';
    } catch {
      return 'en';
    }
  }
}