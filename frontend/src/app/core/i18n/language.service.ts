import { DOCUMENT } from '@angular/common';
import { Injectable, effect, inject, signal } from '@angular/core';

export type AppLang = 'en' | 'ar';

const TRANSLATIONS: Record<AppLang, Record<string, string>> = {
  en: {
    campaigns: 'Campaigns',
    myPledges: 'My pledges',
    followed: 'Followed',
    dashboard: 'Dashboard',
    adminDashboard: 'Admin dashboard',
    login: 'Login',
    register: 'Register',
    logout: 'Logout',
  },
  ar: {
    campaigns: 'الحملات',
    myPledges: 'تبرعاتي',
    followed: 'المتابَعة',
    dashboard: 'لوحة التحكم',
    adminDashboard: 'لوحة الإدارة',
    login: 'تسجيل الدخول',
    register: 'إنشاء حساب',
    logout: 'تسجيل الخروج',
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

  private readInitialLang(): AppLang {
    try {
      return localStorage.getItem('fundrise_lang') === 'ar' ? 'ar' : 'en';
    } catch {
      return 'en';
    }
  }
}
