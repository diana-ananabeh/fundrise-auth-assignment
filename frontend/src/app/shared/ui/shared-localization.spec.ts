import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { LanguageService } from '../../core/i18n/language.service';
import type { CampaignStatus } from '../../core/models/campaign-status';

import { DashboardFooterComponent } from '../../layouts/dashboard-layout/dashboard-footer/dashboard-footer.component';
import { ConfirmDialogComponent } from './confirm-dialog/confirm-dialog';
import { StatusBadgeComponent } from './status-badge/status-badge';

describe('Shared UI localization', () => {
  let i18n: LanguageService;

  let savedLanguage: string | null;
  let originalLang: string;
  let originalDir: string;

  const originalShowModal = Object.getOwnPropertyDescriptor(
    HTMLDialogElement.prototype,
    'showModal',
  );

  const originalClose = Object.getOwnPropertyDescriptor(
    HTMLDialogElement.prototype,
    'close',
  );

  beforeEach(async () => {
    savedLanguage = localStorage.getItem('fundrise_lang');
    originalLang = document.documentElement.lang;
    originalDir = document.documentElement.dir;

    localStorage.setItem('fundrise_lang', 'en');

    Object.defineProperty(
      HTMLDialogElement.prototype,
      'showModal',
      {
        configurable: true,
        writable: true,
        value: function (this: HTMLDialogElement): void {
          this.setAttribute('open', '');
        },
      },
    );

    Object.defineProperty(
      HTMLDialogElement.prototype,
      'close',
      {
        configurable: true,
        writable: true,
        value: function (this: HTMLDialogElement): void {
          this.removeAttribute('open');
        },
      },
    );

    await TestBed.configureTestingModule({
      imports: [
        StatusBadgeComponent,
        ConfirmDialogComponent,
        DashboardFooterComponent,
      ],
      providers: [provideRouter([])],
    }).compileComponents();

    i18n = TestBed.inject(LanguageService);
    i18n.lang.set('en');
  });

  afterEach(() => {
    TestBed.resetTestingModule();

    if (savedLanguage === null) {
      localStorage.removeItem('fundrise_lang');
    } else {
      localStorage.setItem('fundrise_lang', savedLanguage);
    }

    document.documentElement.lang = originalLang;
    document.documentElement.dir = originalDir;

    if (originalShowModal) {
      Object.defineProperty(
        HTMLDialogElement.prototype,
        'showModal',
        originalShowModal,
      );
    } else {
      Reflect.deleteProperty(
        HTMLDialogElement.prototype,
        'showModal',
      );
    }

    if (originalClose) {
      Object.defineProperty(
        HTMLDialogElement.prototype,
        'close',
        originalClose,
      );
    } else {
      Reflect.deleteProperty(
        HTMLDialogElement.prototype,
        'close',
      );
    }
  });

  const statuses: [
    CampaignStatus,
    string,
    string,
    string,
  ][] = [
    ['Draft', 'Draft', 'مسودة', 'bg-secondary'],
    [
      'PendingReview',
      'Pending Review',
      'قيد المراجعة',
      'bg-warning',
    ],
    ['Live', 'Live', 'نشطة', 'bg-success'],
    ['Rejected', 'Rejected', 'مرفوضة', 'bg-danger'],
    ['Successful', 'Successful', 'ناجحة', 'bg-info'],
    ['Failed', 'Failed', 'غير ناجحة', 'bg-dark'],
    ['Cancelled', 'Cancelled', 'ملغاة', 'bg-light'],
  ];

  it.each(statuses)(
    'translates %s without changing its API value or badge color',
    (status, english, arabic, color) => {
      const fixture =
        TestBed.createComponent(StatusBadgeComponent);

      fixture.componentRef.setInput('status', status);
      fixture.detectChanges();

      const badge: HTMLElement =
        fixture.nativeElement.querySelector('.badge');

      expect(badge.textContent?.trim()).toBe(english);
      expect(badge.classList.contains(color)).toBe(true);

      i18n.lang.set('ar');
      fixture.detectChanges();

      expect(badge.textContent?.trim()).toBe(arabic);
      expect(badge.classList.contains(color)).toBe(true);
      expect(fixture.componentInstance.status()).toBe(status);

      i18n.lang.set('en');
      fixture.detectChanges();

      expect(badge.textContent?.trim()).toBe(english);
    },
  );

  it('translates default dialog labels and required-reason feedback', () => {
    const fixture =
      TestBed.createComponent(ConfirmDialogComponent);

    fixture.componentRef.setInput('open', true);
    fixture.componentRef.setInput('requireReason', true);
    fixture.detectChanges();

    const confirmButton: HTMLButtonElement =
      fixture.nativeElement.querySelector('.btn-danger');

    const field: HTMLTextAreaElement =
      fixture.nativeElement.querySelector('textarea');

    expect(confirmButton.disabled).toBe(true);
    expect(field.placeholder).toBe('Enter a reason...');

    i18n.lang.set('ar');
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain(
      'هل أنت متأكد؟',
    );
    expect(fixture.nativeElement.textContent).toContain(
      'يجب إدخال سبب قبل المتابعة.',
    );
    expect(field.placeholder).toBe('أدخل السبب...');
    expect(confirmButton.textContent).toContain('تأكيد');
    expect(confirmButton.disabled).toBe(true);
  });

  it('preserves the entered reason when language changes and translates length feedback', () => {
    const fixture =
      TestBed.createComponent(ConfirmDialogComponent);

    fixture.componentRef.setInput('open', true);
    fixture.componentRef.setInput('requireReason', true);
    fixture.componentRef.setInput('maxLength', 5);
    fixture.componentRef.setInput('closeOnConfirm', false);
    fixture.detectChanges();

    const field: HTMLTextAreaElement =
      fixture.nativeElement.querySelector('textarea');

    const confirmButton: HTMLButtonElement =
      fixture.nativeElement.querySelector('.btn-danger');

    const confirmed = vi.fn();
    fixture.componentInstance.confirmed.subscribe(confirmed);

    field.value = 'abcdef';
    field.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(confirmButton.disabled).toBe(true);

    i18n.lang.set('ar');
    fixture.detectChanges();

    expect(field.value).toBe('abcdef');
    expect(fixture.nativeElement.textContent).toContain(
      'يجب ألا يتجاوز السبب 5 حرف.',
    );

    confirmButton.click();

    expect(confirmed).not.toHaveBeenCalled();

    field.value = '  abc';
    field.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(confirmButton.disabled).toBe(false);

    confirmButton.click();

    expect(confirmed).toHaveBeenCalledWith('abc');
  });

  it('preserves explicit parent text and translates the busy state', () => {
    const fixture =
      TestBed.createComponent(ConfirmDialogComponent);

    fixture.componentRef.setInput('open', true);
    fixture.componentRef.setInput('title', 'Custom title');
    fixture.componentRef.setInput('message', 'Custom message');
    fixture.componentRef.setInput('confirmText', 'Custom confirm');
    fixture.componentRef.setInput('cancelText', 'Custom cancel');
    fixture.detectChanges();

    i18n.lang.set('ar');
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain(
      'Custom title',
    );
    expect(fixture.nativeElement.textContent).toContain(
      'Custom message',
    );
    expect(fixture.nativeElement.textContent).toContain(
      'Custom confirm',
    );
    expect(fixture.nativeElement.textContent).toContain(
      'Custom cancel',
    );

    fixture.componentRef.setInput('busy', true);
    fixture.detectChanges();

    const confirmButton: HTMLButtonElement =
      fixture.nativeElement.querySelector('.btn-danger');

    const cancelButton: HTMLButtonElement =
      fixture.nativeElement.querySelector('.btn-outline-secondary');

    expect(confirmButton.textContent).toContain(
      'جارٍ المعالجة...',
    );
    expect(confirmButton.disabled).toBe(true);
    expect(cancelButton.disabled).toBe(true);
  });

  it('translates the footer while preserving attribution and link destinations', () => {
    const fixture =
      TestBed.createComponent(DashboardFooterComponent);

    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain(
      'Back to public site',
    );

    i18n.lang.set('ar');
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain(
      'العودة إلى الموقع العام',
    );
    expect(fixture.nativeElement.textContent).toContain(
      'ترخيص MIT',
    );

    const publicLink: HTMLAnchorElement =
      fixture.nativeElement.querySelector(
        'a[href="/campaigns"]',
      );

    const creditLink: HTMLAnchorElement =
      fixture.nativeElement.querySelector(
        'a[href="https://colorlib.com/wp/"]',
      );

    expect(publicLink).not.toBeNull();
    expect(creditLink).not.toBeNull();
    expect(creditLink.textContent).toContain('Colorlib');
  });
});