import {
  HttpErrorResponse,
  HttpResponse,
} from '@angular/common/http';
import {
  ComponentFixture,
  TestBed,
} from '@angular/core/testing';
import { of, Subject, throwError } from 'rxjs';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { LanguageService } from '../../../../core/i18n/language.service';
import { ToastService } from '../../../../core/toast/toast.service';

import { ReportsService } from '../../services/reports';
import { Reports } from './reports';

describe('Reports', () => {
  let fixture: ComponentFixture<Reports>;
  let component: Reports;

  let savedLanguage: string | null;
  let originalLang: string;
  let originalDir: string;

  const service = {
    downloadReport: vi.fn(),
  };

  const toast = {
    showSuccess: vi.fn(),
  };

  const pdfType = 'application/pdf';
  const excelType =
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

  function setDates(): void {
    component.form.patchValue({
      startDate: '2026-01-01',
      endDate: '2026-12-31',
    });
  }

  function fileResponse(
    type: string,
    filename?: string,
  ): HttpResponse<Blob> {
    return new HttpResponse({
      body: new Blob(['report'], { type }),
      headers: filename
        ? new HttpResponse().headers.set(
            'Content-Disposition',
            filename,
          )
        : undefined,
    });
  }

  beforeEach(async () => {
    vi.resetAllMocks();

    savedLanguage = localStorage.getItem('fundrise_lang');
    originalLang = document.documentElement.lang;
    originalDir = document.documentElement.dir;

    localStorage.setItem('fundrise_lang', 'en');

    await TestBed.configureTestingModule({
      imports: [Reports],
      providers: [
        {
          provide: ReportsService,
          useValue: service,
        },
        {
          provide: ToastService,
          useValue: toast,
        },
      ],
    }).compileComponents();

    TestBed.inject(LanguageService).lang.set('en');

    fixture = TestBed.createComponent(Reports);
    component = fixture.componentInstance;
    fixture.detectChanges();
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

    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('should create with an invalid empty date range', () => {
    expect(component).toBeTruthy();
    expect(component.form.invalid).toBe(true);
    expect(component.form.controls.format.value).toBe('excel');
  });

  it('should block missing dates', () => {
    component.download();

    expect(service.downloadReport).not.toHaveBeenCalled();
    expect(component.form.touched).toBe(true);
  });

  it('should block a reversed date range', () => {
    component.form.patchValue({
      startDate: '2026-12-31',
      endDate: '2026-01-01',
    });

    component.download();

    expect(
      component.form.hasError('invalidDateRange'),
    ).toBe(true);

    expect(service.downloadReport).not.toHaveBeenCalled();
  });

  it('should allow the same start and end date', () => {
    component.form.patchValue({
      startDate: '2026-12-18',
      endDate: '2026-12-18',
    });

    expect(component.form.valid).toBe(true);
  });

  it.each([
    '2026-02-30',
    '2026-13-01',
    '9999-12-31',
    '0000-01-01',
    'invalid',
  ])('should reject invalid end date %s', (endDate) => {
    setDates();

    component.form.controls.endDate.setValue(endDate);
    component.download();

    expect(component.form.invalid).toBe(true);
    expect(service.downloadReport).not.toHaveBeenCalled();
  });

  it('should disable the download button when dates are missing', () => {
    const button: HTMLButtonElement =
      fixture.nativeElement.querySelector(
        'button[type="submit"]',
      );

    expect(button.disabled).toBe(true);
  });

  it('should prevent duplicate downloads while a request is pending', () => {
    setDates();

    const response = new Subject<HttpResponse<Blob>>();

    service.downloadReport.mockReturnValue(response);

    component.download();
    component.download();

    expect(service.downloadReport).toHaveBeenCalledTimes(1);
    expect(component.downloading()).toBe(true);
    expect(component.form.disabled).toBe(true);

    response.complete();

    expect(component.downloading()).toBe(false);
    expect(component.form.enabled).toBe(true);
  });

  it.each([
    ['excel', excelType, 'report.xlsx'],
    ['pdf', pdfType, 'report.pdf'],
  ] as const)(
    'should download %s with the server filename and revoke the URL',
    (format, contentType, filename) => {
      vi.useFakeTimers();

      const createUrl = vi
        .spyOn(URL, 'createObjectURL')
        .mockReturnValue('blob:test-report');

      const revokeUrl = vi
        .spyOn(URL, 'revokeObjectURL')
        .mockImplementation(() => {});

      let downloadedName = '';

      vi.spyOn(HTMLAnchorElement.prototype, 'click')
        .mockImplementation(function (
          this: HTMLAnchorElement,
        ) {
          downloadedName = this.download;
        });

      setDates();
      component.form.controls.format.setValue(format);

      service.downloadReport.mockReturnValue(
        of(
          fileResponse(
            contentType,
            `attachment; filename="${filename}"`,
          ),
        ),
      );

      component.download();

      expect(service.downloadReport).toHaveBeenCalledWith(
        format,
        {
          startDate: '2026-01-01',
          endDate: '2026-12-31',
        },
      );

      expect(createUrl).toHaveBeenCalledTimes(1);
      expect(downloadedName).toBe(filename);
      expect(toast.showSuccess).toHaveBeenCalled();
      expect(component.downloading()).toBe(false);

      expect(
        document.querySelector('a[download]'),
      ).toBeNull();

      vi.advanceTimersByTime(30_000);

      expect(revokeUrl).toHaveBeenCalledWith(
        'blob:test-report',
      );
    },
  );

  const filenameCases: [
    string | undefined,
    string,
  ][] = [
    [
      undefined,
      'FundRise-Financial-Report-2026-01-01-2026-12-31.pdf',
    ],
    [
      'attachment; filename="report.exe"',
      'FundRise-Financial-Report-2026-01-01-2026-12-31.pdf',
    ],
    [
      "attachment; filename*=UTF-8''Report%20Test.pdf",
      'Report Test.pdf',
    ],
    [
      "attachment; filename*=UTF-8''%ZZ.pdf",
      'FundRise-Financial-Report-2026-01-01-2026-12-31.pdf',
    ],
  ];

  it.each(filenameCases)(
    'should safely resolve the filename from %s',
    (header, expected) => {
      vi.useFakeTimers();

      vi.spyOn(URL, 'createObjectURL')
        .mockReturnValue('blob:test');

      vi.spyOn(URL, 'revokeObjectURL')
        .mockImplementation(() => {});

      let downloadedName = '';

      vi.spyOn(HTMLAnchorElement.prototype, 'click')
        .mockImplementation(function (
          this: HTMLAnchorElement,
        ) {
          downloadedName = this.download;
        });

      setDates();
      component.form.controls.format.setValue('pdf');

      service.downloadReport.mockReturnValue(
        of(fileResponse(pdfType, header)),
      );

      component.download();

      expect(downloadedName).toBe(expected);

      vi.advanceTimersByTime(30_000);
    },
  );

  it('should reject an empty report', () => {
    setDates();

    service.downloadReport.mockReturnValue(
      of(
        new HttpResponse({
          body: new Blob([]),
        }),
      ),
    );

    component.download();

    expect(component.error()).toContain('empty');
    expect(toast.showSuccess).not.toHaveBeenCalled();
  });

  it('should reject an unexpected file format', () => {
    setDates();

    service.downloadReport.mockReturnValue(
      of(fileResponse('text/html')),
    );

    component.download();

    expect(component.error()).toContain(
      'Invalid report file format',
    );
    expect(toast.showSuccess).not.toHaveBeenCalled();
  });

  it('should display a blob API error and allow another attempt', async () => {
    setDates();

    service.downloadReport.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 400,
            error: new Blob(
              [
                JSON.stringify({
                  detail: 'Invalid report dates.',
                }),
              ],
              {
                type: 'application/problem+json',
              },
            ),
          }),
      ),
    );

    component.download();

    await vi.waitFor(() => {
      expect(component.error()).toBe('Invalid report dates.');
      expect(component.downloading()).toBe(false);
      expect(component.form.enabled).toBe(true);
    });
  });

  it('should handle a network error', async () => {
    setDates();

    service.downloadReport.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 0,
            error: new ProgressEvent('error'),
          }),
      ),
    );

    component.download();

    await vi.waitFor(() => {
      expect(component.error()).toBe(
        'Unable to connect to the server.',
      );
      expect(component.downloading()).toBe(false);
    });
  });

  it('should cancel the pending subscription on destruction', () => {
    setDates();

    const response = new Subject<HttpResponse<Blob>>();

    service.downloadReport.mockReturnValue(response);
    component.download();

    expect(response.observed).toBe(true);

    fixture.destroy();

    expect(response.observed).toBe(false);
  });

  it('should translate validation and preserve entered dates when switching language', () => {
    const i18n = TestBed.inject(LanguageService);

    i18n.lang.set('ar');

    component.download();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain(
      'تصدير تقرير',
    );
    expect(fixture.nativeElement.textContent).toContain(
      'تاريخ البداية مطلوب.',
    );
    expect(fixture.nativeElement.textContent).toContain(
      'تاريخ النهاية مطلوب.',
    );

    setDates();
    fixture.detectChanges();

    i18n.lang.set('en');
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain(
      'Download Report',
    );

    expect(component.form.getRawValue()).toEqual({
      startDate: '2026-01-01',
      endDate: '2026-12-31',
      format: 'excel',
    });

    expect(service.downloadReport).not.toHaveBeenCalled();
  });

  it('should preserve format and ISO dates when downloading from Arabic', () => {
    vi.useFakeTimers();

    vi.spyOn(URL, 'createObjectURL')
      .mockReturnValue('blob:arabic-report');

    const revokeUrl = vi
      .spyOn(URL, 'revokeObjectURL')
      .mockImplementation(() => {});

    let downloadedName = '';

    vi.spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(function (
        this: HTMLAnchorElement,
      ) {
        downloadedName = this.download;
      });

    TestBed.inject(LanguageService).lang.set('ar');

    setDates();
    component.form.controls.format.setValue('pdf');

    service.downloadReport.mockReturnValue(
      of(
        fileResponse(
          pdfType,
          'attachment; filename="financial-report.pdf"',
        ),
      ),
    );

    component.download();

    expect(service.downloadReport).toHaveBeenCalledWith(
      'pdf',
      {
        startDate: '2026-01-01',
        endDate: '2026-12-31',
      },
    );

    expect(downloadedName).toBe('financial-report.pdf');
    expect(toast.showSuccess).toHaveBeenCalledWith(
      'التقرير جاهز.',
    );

    vi.advanceTimersByTime(30_000);

    expect(revokeUrl).toHaveBeenCalledWith(
      'blob:arabic-report',
    );
  });

  it('should translate invalid-file feedback in Arabic', () => {
    TestBed.inject(LanguageService).lang.set('ar');

    setDates();

    service.downloadReport.mockReturnValue(
      of(fileResponse('text/html')),
    );

    component.download();
    fixture.detectChanges();

    expect(component.error()).toBe(
      'صيغة ملف التقرير غير صحيحة.',
    );

    const dismiss: HTMLButtonElement =
      fixture.nativeElement.querySelector(
        'button[aria-label="إغلاق"]',
      );

    expect(dismiss).not.toBeNull();

    dismiss.click();
    fixture.detectChanges();

    expect(component.error()).toBe('');
    expect(toast.showSuccess).not.toHaveBeenCalled();
  });
});