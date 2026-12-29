import { TestBed } from '@angular/core/testing';
import { LanguageService } from './language.service';

describe('Category localization', () => {
  let service: LanguageService;

  beforeEach(() => {
    service = TestBed.inject(LanguageService);
  });

  it('translates all five known category names in Arabic', () => {
    service.lang.set('ar');

    const categories = [
      ['Community', 'المجتمع'],
      ['Education', 'التعليم'],
      ['Health', 'الصحة'],
      ['Environment', 'البيئة'],
      ['Technology', 'التكنولوجيا'],
    ] as const;

    for (const [name, label] of categories) {
      expect(service.categoryLabel(name)).toBe(label);
    }
  });

  it('updates category labels when the language changes', () => {
    service.lang.set('en');

    expect(service.categoryLabel('Education')).toBe(
      'Education'
    );

    service.lang.set('ar');

    expect(service.categoryLabel('Education')).toBe(
      'التعليم'
    );

    service.lang.set('en');

    expect(service.categoryLabel('Education')).toBe(
      'Education'
    );
  });

  it('matches known category names case-insensitively', () => {
    service.lang.set('ar');

    expect(service.categoryLabel('education')).toBe(
      'التعليم'
    );

    expect(service.categoryLabel('EDUCATION')).toBe(
      'التعليم'
    );

    expect(service.categoryLabel('  Education  ')).toBe(
      'التعليم'
    );
  });

  it('preserves unknown administrator-created category names', () => {
    for (const lang of ['en', 'ar'] as const) {
      service.lang.set(lang);

      expect(service.categoryLabel('Animal Welfare')).toBe(
        'Animal Welfare'
      );

      expect(service.categoryLabel('الفنون')).toBe(
        'الفنون'
      );
    }
  });
});