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
    heroBadge: 'TRANSPARENT CROWDFUNDING',
    heroTitle: "A small pledge becomes someone's whole tomorrow.",
    heroSubtitle:
      'FundRise connects everyday backers directly with verified campaigns — education, healthcare, community projects, and emergency relief.',
    exploreCampaigns: 'Explore Campaigns',
    campaignsLive: 'Campaigns live',
    donateNow: 'Donate Now',
    totalCampaigns: 'Total Campaigns',
    totalBackers: 'Total Backers',
    avgFunded: 'Avg. Funded',
    fundsRaised: 'Funds Raised',
    viewCampaign: 'View Campaign',
    live: 'Live',
    featuredCampaign: 'Featured Campaign',
    howItWorks: 'How it works',
    step1Title: 'Choose a campaign you care about',
    step1Desc: 'Browse verified campaigns and pick a cause that speaks to you.',
    step2Title: 'Donate securely via PayPal',
    step2Desc: 'Pledge in seconds through our secure PayPal checkout.',
    step3Title: 'Track your impact',
    step3Desc: 'Follow campaign updates and real-time progress until the goal is met.',
    daysLeft: 'days left',
    ended: 'Ended',
    verified: 'Verified',
    all: 'All',
    backers: 'backers',
    raised: 'raised',
    of: 'of',
    ctaTitle: 'Someone, somewhere, is waiting on the other side of your generosity.',
    ctaSubtitle: 'Every pledge, however small, moves a real story forward today.',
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
    heroBadge: 'تمويل جماعي شفاف',
    heroTitle: 'تعهد صغير يصبح غداً كاملاً لشخص ما',
    heroSubtitle:
      'تربط FundRise الداعمين مباشرةً بحملات موثوقة — التعليم، الرعاية الصحية، المشاريع المجتمعية، والإغاثة الطارئة.',
    exploreCampaigns: 'استكشف الحملات',
    campaignsLive: 'حملات نشطة',
    donateNow: 'تبرع الآن',
    totalCampaigns: 'إجمالي الحملات',
    totalBackers: 'إجمالي الداعمين',
    avgFunded: 'متوسط التمويل',
    fundsRaised: 'الأموال التي تم جمعها',
    viewCampaign: 'عرض الحملة',
    live: 'مباشر',
    featuredCampaign: 'حملة مميزة',
    howItWorks: 'كيف يعمل الموقع',
    step1Title: 'اختر حملة تهمك',
    step1Desc: 'تصفح الحملات واختر القضية التي تلامس قلبك.',
    step2Title: 'تبرع بأمان عبر PayPal',
    step2Desc: 'ساهم خلال ثوانٍ عبر بوابة الدفع الآمنة PayPal.',
    step3Title: 'تابع أثر تبرعك',
    step3Desc: 'شاهد التحديثات وتقدّم الحملة لحظة بلحظة حتى تحقق هدفها.',
    daysLeft: 'يوم متبقي',
    ended: 'انتهت',
    verified: 'موثقة',
    all: 'الكل',
    backers: 'داعم',
    raised: 'تم جمع',
    of: 'من',
    ctaTitle: 'هناك من ينتظر أثر كرمك في مكان ما.',
    ctaSubtitle: 'كل مساهمة، مهما كانت صغيرة، تصنع فرقاً حقيقياً اليوم.',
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
