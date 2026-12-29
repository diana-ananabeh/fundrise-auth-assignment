import {
  ComponentFixture,
  TestBed,
} from '@angular/core/testing';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { LanguageService } from '../../../core/i18n/language.service';
import { PaginationComponent } from './pagination';

describe('PaginationComponent', () => {
  let fixture: ComponentFixture<PaginationComponent>;
  let i18n: LanguageService;

  let savedLanguage: string | null;
  let originalLang: string;
  let originalDir: string;

  function buttons(): NodeListOf<HTMLButtonElement> {
    return fixture.nativeElement.querySelectorAll('button');
  }

  function summary(): string {
    const element: HTMLElement =
      fixture.nativeElement.querySelector('p');

    return element.textContent?.replace(/\s+/g, ' ').trim() ?? '';
  }

  beforeEach(async () => {
    savedLanguage = localStorage.getItem('fundrise_lang');
    originalLang = document.documentElement.lang;
    originalDir = document.documentElement.dir;

    localStorage.setItem('fundrise_lang', 'en');

    await TestBed.configureTestingModule({
      imports: [PaginationComponent],
    }).compileComponents();

    i18n = TestBed.inject(LanguageService);
    i18n.lang.set('en');

    fixture = TestBed.createComponent(PaginationComponent);
    fixture.componentRef.setInput('page', 1);
    fixture.componentRef.setInput('totalPages', 3);
    fixture.detectChanges();
  });

  afterEach(() => {
    fixture.destroy();
    TestBed.resetTestingModule();

    if (savedLanguage === null) {
      localStorage.removeItem('fundrise_lang');
    } else {
      localStorage.setItem('fundrise_lang', savedLanguage);
    }

    document.documentElement.lang = originalLang;
    document.documentElement.dir = originalDir;
  });

  it('disables Previous on the first page and Next on the last page', () => {
    expect(buttons()[0].disabled).toBe(true);
    expect(buttons()[1].disabled).toBe(false);

    fixture.componentRef.setInput('page', 3);
    fixture.detectChanges();

    expect(buttons()[0].disabled).toBe(false);
    expect(buttons()[1].disabled).toBe(true);
  });

  it('emits the requested page when an enabled button is clicked', () => {
    fixture.componentRef.setInput('page', 2);
    fixture.componentRef.setInput('totalPages', 4);
    fixture.detectChanges();

    const onPageChange = vi.fn();
    fixture.componentInstance.pageChange.subscribe(onPageChange);

    buttons()[0].click();

    expect(onPageChange).toHaveBeenLastCalledWith(1);

    buttons()[1].click();

    expect(onPageChange).toHaveBeenLastCalledWith(3);
  });

  it('keeps both controls disabled when there are no pages', () => {
    fixture.componentRef.setInput('totalPages', 0);
    fixture.detectChanges();

    expect(buttons()[0].disabled).toBe(true);
    expect(buttons()[1].disabled).toBe(true);
    expect(summary()).toBe('No pages available');
  });

  it('disables both controls when the parent disables pagination', () => {
    fixture.componentRef.setInput('page', 2);
    fixture.componentRef.setInput('totalPages', 4);
    fixture.componentRef.setInput('disabled', true);
    fixture.detectChanges();

    const onPageChange = vi.fn();
    fixture.componentInstance.pageChange.subscribe(onPageChange);

    expect(buttons()[0].disabled).toBe(true);
    expect(buttons()[1].disabled).toBe(true);

    buttons()[0].click();
    buttons()[1].click();

    expect(onPageChange).not.toHaveBeenCalled();
  });

  it('restores pagination controls when the parent enables pagination again', () => {
    fixture.componentRef.setInput('page', 2);
    fixture.componentRef.setInput('totalPages', 4);
    fixture.componentRef.setInput('disabled', true);
    fixture.detectChanges();

    const onPageChange = vi.fn();
    fixture.componentInstance.pageChange.subscribe(onPageChange);

    expect(buttons()[0].disabled).toBe(true);
    expect(buttons()[1].disabled).toBe(true);

    fixture.componentRef.setInput('disabled', false);
    fixture.detectChanges();

    expect(buttons()[0].disabled).toBe(false);
    expect(buttons()[1].disabled).toBe(false);

    buttons()[0].click();

    expect(onPageChange).toHaveBeenLastCalledWith(1);

    buttons()[1].click();

    expect(onPageChange).toHaveBeenLastCalledWith(3);
    expect(onPageChange).toHaveBeenCalledTimes(2);
  });

  it('translates labels and reverses arrows when switching language', () => {
    fixture.componentRef.setInput('page', 2);
    fixture.componentRef.setInput('totalPages', 4);
    fixture.detectChanges();

    const onPageChange = vi.fn();
    fixture.componentInstance.pageChange.subscribe(onPageChange);

    expect(summary()).toBe('Page 2 of 4');
    expect(buttons()[0].textContent).toContain('Previous');
    expect(buttons()[1].textContent).toContain('Next');

    i18n.lang.set('ar');
    fixture.detectChanges();

    expect(summary()).toBe('الصفحة 2 من 4');
    expect(buttons()[0].textContent).toContain('السابق');
    expect(buttons()[1].textContent).toContain('التالي');

    expect(buttons()[0].getAttribute('aria-label')).toBe(
      'الانتقال إلى الصفحة السابقة',
    );
    expect(buttons()[1].getAttribute('aria-label')).toBe(
      'الانتقال إلى الصفحة التالية',
    );

    const navigation: HTMLElement =
      fixture.nativeElement.querySelector('nav');

    expect(navigation.getAttribute('aria-label')).toBe(
      'التنقّل بين الصفحات',
    );

    expect(
      buttons()[0].querySelector('i')?.classList.contains(
        'bi-chevron-right',
      ),
    ).toBe(true);

    expect(
      buttons()[1].querySelector('i')?.classList.contains(
        'bi-chevron-left',
      ),
    ).toBe(true);

    // Changing language must not trigger page navigation.
    expect(onPageChange).not.toHaveBeenCalled();

    buttons()[0].click();
    expect(onPageChange).toHaveBeenLastCalledWith(1);

    buttons()[1].click();
    expect(onPageChange).toHaveBeenLastCalledWith(3);

    i18n.lang.set('en');
    fixture.detectChanges();

    expect(summary()).toBe('Page 2 of 4');

    expect(
      buttons()[0].querySelector('i')?.classList.contains(
        'bi-chevron-left',
      ),
    ).toBe(true);

    expect(
      buttons()[1].querySelector('i')?.classList.contains(
        'bi-chevron-right',
      ),
    ).toBe(true);
  });

  it('translates the empty state and keeps controls disabled in Arabic', () => {
    fixture.componentRef.setInput('totalPages', 0);
    i18n.lang.set('ar');
    fixture.detectChanges();

    expect(summary()).toBe('لا توجد صفحات متاحة');
    expect(buttons()[0].disabled).toBe(true);
    expect(buttons()[1].disabled).toBe(true);

    const onPageChange = vi.fn();
    fixture.componentInstance.pageChange.subscribe(onPageChange);

    buttons()[0].click();
    buttons()[1].click();

    expect(onPageChange).not.toHaveBeenCalled();
  });
});