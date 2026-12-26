import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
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

import { environment } from '../../../../../environments/environment';
import { LanguageService } from '../../../../core/i18n/language.service';
import { ToastService } from '../../../../core/toast/toast.service';

import { JobsComponent } from './jobs.component';

describe('JobsComponent', () => {
  let fixture: ComponentFixture<JobsComponent>;
  let component: JobsComponent;
  let httpMock: HttpTestingController;
  let toast: ToastService;
  let i18n: LanguageService;

  let savedLanguage: string | null;
  let originalLang: string;
  let originalDir: string;

  const apiUrl = `${environment.apiUrl}/admin/jobs`;

  function buttons(): NodeListOf<HTMLButtonElement> {
    return fixture.nativeElement.querySelectorAll(
      'button.btn-primary',
    );
  }

  beforeEach(async () => {
    savedLanguage = localStorage.getItem('fundrise_lang');
    originalLang = document.documentElement.lang;
    originalDir = document.documentElement.dir;

    localStorage.setItem('fundrise_lang', 'en');

    await TestBed.configureTestingModule({
      imports: [JobsComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    }).compileComponents();

    i18n = TestBed.inject(LanguageService);
    i18n.lang.set('en');

    fixture = TestBed.createComponent(JobsComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    toast = TestBed.inject(ToastService);

    vi.spyOn(toast, 'showInfo');
    vi.spyOn(toast, 'showError');

    fixture.detectChanges();
  });

  afterEach(() => {
    try {
      httpMock.verify();
    } finally {
      fixture.destroy();
      TestBed.resetTestingModule();

      if (savedLanguage === null) {
        localStorage.removeItem('fundrise_lang');
      } else {
        localStorage.setItem('fundrise_lang', savedLanguage);
      }

      document.documentElement.lang = originalLang;
      document.documentElement.dir = originalDir;

      vi.restoreAllMocks();
    }
  });

  it('should render the three jobs', () => {
    const text = fixture.nativeElement.textContent as string;

    expect(text).toContain('Close ended campaigns');
    expect(text).toContain('Ending-soon notifications');
    expect(text).toContain('Cleanup pending pledges');

    expect(text).toContain('close-ended-campaigns');
    expect(text).toContain('ending-soon');
    expect(text).toContain('cleanup-pending-pledges');
  });

  it('should set runningJobId, show spinner state, and toast queued message on 202', () => {
    expect(buttons().length).toBe(3);

    buttons()[0].click();
    fixture.detectChanges();

    expect(component.runningJobId()).toBe(
      'close-ended-campaigns',
    );
    expect(buttons()[0].disabled).toBe(true);
    expect(buttons()[0].textContent).toContain('Queuing');

    const request = httpMock.expectOne(
      `${apiUrl}/close-ended-campaigns/trigger`,
    );

    expect(request.request.method).toBe('POST');

    request.flush(
      {
        jobId: 'close-ended-campaigns',
        message: 'Job queued. Check the console log or /hangfire.',
      },
      {
        status: 202,
        statusText: 'Accepted',
      },
    );

    fixture.detectChanges();

    expect(component.runningJobId()).toBeNull();
    expect(toast.showInfo).toHaveBeenCalledWith(
      'Job queued. Check the console log or /hangfire.',
    );
    expect(toast.showError).not.toHaveBeenCalled();
  });

  it('should disable all trigger buttons while any job is running', () => {
    buttons()[1].click();
    fixture.detectChanges();

    expect(component.runningJobId()).toBe('ending-soon');

    buttons().forEach(
      (button) => expect(button.disabled).toBe(true),
    );

    const request = httpMock.expectOne(
      `${apiUrl}/ending-soon/trigger`,
    );

    request.flush(
      {
        jobId: 'ending-soon',
        message: 'Job queued.',
      },
      {
        status: 202,
        statusText: 'Accepted',
      },
    );

    fixture.detectChanges();

    buttons().forEach(
      (button) => expect(button.disabled).toBe(false),
    );
  });

  it('should show error toast and clear running state on failure', () => {
    buttons()[2].click();
    fixture.detectChanges();

    const request = httpMock.expectOne(
      `${apiUrl}/cleanup-pending-pledges/trigger`,
    );

    request.flush(
      {
        detail: "Unknown job 'cleanup-pending-pledges'.",
      },
      {
        status: 404,
        statusText: 'Not Found',
      },
    );

    fixture.detectChanges();

    expect(component.runningJobId()).toBeNull();
    expect(toast.showError).toHaveBeenCalled();
    expect(toast.showInfo).not.toHaveBeenCalled();
  });

  it('should translate the page without triggering any job', () => {
    i18n.lang.set('ar');
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent as string;

    expect(text).toContain('المهام المتاحة');
    expect(text).toContain('إغلاق الحملات المنتهية');
    expect(text).toContain('إشعارات قرب انتهاء الحملات');
    expect(text).toContain('تنظيف التبرعات المعلّقة');

    expect(text).toContain('close-ended-campaigns');
    expect(text).toContain('ending-soon');
    expect(text).toContain('cleanup-pending-pledges');

    buttons().forEach(
      (button) => expect(button.textContent).toContain('تشغيل'),
    );

    httpMock.expectNone(
      (request) => request.url.startsWith(apiUrl),
    );

    i18n.lang.set('en');
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain(
      'Available jobs',
    );
  });

  it('should keep the API job ID and show an Arabic queue acknowledgement', () => {
    i18n.lang.set('ar');
    fixture.detectChanges();

    buttons()[1].click();
    fixture.detectChanges();

    expect(buttons()[1].textContent).toContain(
      'جارٍ الإضافة إلى قائمة الانتظار',
    );

    const request = httpMock.expectOne(
      `${apiUrl}/ending-soon/trigger`,
    );

    expect(request.request.method).toBe('POST');

    request.flush(
      {
        jobId: 'ending-soon',
        message: 'Job queued.',
      },
      {
        status: 202,
        statusText: 'Accepted',
      },
    );

    fixture.detectChanges();

    expect(component.runningJobId()).toBeNull();
    expect(toast.showInfo).toHaveBeenCalledWith(
      'أُضيفت مهمة "إشعارات قرب انتهاء الحملات" إلى قائمة الانتظار، وسيبدأ تنفيذها قريبًا.',
    );
    expect(toast.showError).not.toHaveBeenCalled();
  });
});