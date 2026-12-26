import { HttpErrorResponse } from '@angular/common/http';
import {
  ComponentFixture,
  TestBed,
} from '@angular/core/testing';
import {
  ActivatedRoute,
  convertToParamMap,
  provideRouter,
} from '@angular/router';
import { Subject, of, throwError } from 'rxjs';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { LanguageService } from '../../../../core/i18n/language.service';
import type { CampaignResponse } from '../../../../core/models/campaign.models';
import { ToastService } from '../../../../core/toast/toast.service';

import { CampaignReviewService } from '../../services/campaign-review.service';
import { ReviewQueueComponent } from './review-queue.component';

describe('ReviewQueueComponent', () => {
  let fixture: ComponentFixture<ReviewQueueComponent>;

  let savedLanguage: string | null;
  let originalLang: string;
  let originalDir: string;

  let reviewServiceMock: {
    getPendingReview: ReturnType<typeof vi.fn>;
    approve: ReturnType<typeof vi.fn>;
    reject: ReturnType<typeof vi.fn>;
  };

  const sampleCampaign: CampaignResponse = {
    id: 10,
    categoryId: 3,
    title: 'Clean Water Project',
    summary: 'Summary',
    story: 'Story',
    goal: 5000,
    durationDays: 30,
    status: 'PendingReview',
    coverImageUrl: null,
    submittedAt: '2026-12-01T00:00:00Z',
    launchedAt: null,
    endDate: null,
    decisionReason: null,
    createdAt: '2026-12-01T00:00:00Z',
    raisedAmount: 0,
    backersCount: 0,
    categoryName: 'Education',
    percentFunded: 0,
  };

  function pageResult(
    items: CampaignResponse[] = [sampleCampaign],
    totalPages = 1,
  ) {
    return {
      items,
      totalCount: items.length,
      page: 1,
      pageSize: 10,
      totalPages,
    };
  }

  async function setup(routeId?: string): Promise<void> {
    reviewServiceMock = {
      getPendingReview: vi.fn().mockReturnValue(
        of(pageResult()),
      ),
      approve: vi.fn().mockReturnValue(
        of({ ...sampleCampaign, status: 'Live' }),
      ),
      reject: vi.fn().mockReturnValue(
        of({ ...sampleCampaign, status: 'Rejected' }),
      ),
    };

    await TestBed.configureTestingModule({
      imports: [ReviewQueueComponent],
      providers: [
        provideRouter([]),
        {
          provide: CampaignReviewService,
          useValue: reviewServiceMock,
        },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap(
                routeId ? { id: routeId } : {},
              ),
            },
          },
        },
        ToastService,
      ],
    }).compileComponents();

    TestBed.inject(LanguageService).lang.set('en');

    fixture = TestBed.createComponent(ReviewQueueComponent);
    fixture.detectChanges();
    await fixture.whenStable();
  }

  function click(selector: string): void {
    const button: HTMLButtonElement =
      fixture.nativeElement.querySelector(selector);

    button.click();
    fixture.detectChanges();
  }

  function enterReason(value: string): void {
    const field: HTMLTextAreaElement =
      fixture.nativeElement.querySelector(
        '.cd-modal-card textarea',
      );

    field.value = value;
    field.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }

  function showTwoPages(): void {
    reviewServiceMock.getPendingReview.mockReturnValue(
      of(pageResult([sampleCampaign], 2)),
    );

    click('button.btn-outline-secondary');
  }

  beforeEach(() => {
    savedLanguage = localStorage.getItem('fundrise_lang');
    originalLang = document.documentElement.lang;
    originalDir = document.documentElement.dir;

    localStorage.setItem('fundrise_lang', 'en');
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
  });

  it('should render pending campaigns list', async () => {
    await setup();

    const element: HTMLElement = fixture.nativeElement;

    expect(element.textContent).toContain('Clean Water Project');
    expect(element.textContent).toContain('Pending Review');
    expect(element.textContent).toContain('Education');
  });

  it('should highlight row when :id route param matches', async () => {
    await setup('10');

    const row: HTMLTableRowElement =
      fixture.nativeElement.querySelector('tbody tr');

    expect(row.classList.contains('table-warning')).toBe(true);
  });

  it('should show empty state when no pending campaigns exist', async () => {
    await setup();

    reviewServiceMock.getPendingReview.mockReturnValueOnce(
      of(pageResult([])),
    );

    click('button.btn-outline-secondary');

    expect(fixture.nativeElement.textContent).toContain(
      'No campaigns waiting for review',
    );
  });

  it('should show error state when loading fails', async () => {
    await setup();

    reviewServiceMock.getPendingReview.mockReturnValueOnce(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 500,
            error: { detail: 'Server error' },
          }),
      ),
    );

    click('button.btn-outline-secondary');

    expect(fixture.nativeElement.textContent).toContain(
      'Failed to load review queue',
    );
    expect(fixture.nativeElement.textContent).toContain(
      'Server error',
    );
  });

  it('should remove campaign from list on approve confirm via DOM', async () => {
    await setup();

    reviewServiceMock.getPendingReview.mockReturnValueOnce(
      of(pageResult([])),
    );

    click('button.btn-success');
    click('.cd-modal-card button.btn-success');

    expect(reviewServiceMock.approve).toHaveBeenCalledWith(10);
    expect(fixture.nativeElement.textContent).toContain(
      'No campaigns waiting for review',
    );
  });

  it('should disable Confirm Reject button for an empty reason', async () => {
    await setup();

    click('button.btn-danger');

    const confirmButton: HTMLButtonElement =
      fixture.nativeElement.querySelector(
        '.cd-modal-card button.btn-danger',
      );

    expect(confirmButton.disabled).toBe(true);

    enterReason('   ');

    expect(confirmButton.disabled).toBe(true);
    expect(reviewServiceMock.reject).not.toHaveBeenCalled();
  });

  it('should close dialog and remove row on successful reject', async () => {
    await setup();

    reviewServiceMock.getPendingReview.mockReturnValueOnce(
      of(pageResult([])),
    );

    click('button.btn-danger');
    enterReason('Missing details');
    click('.cd-modal-card button.btn-danger');

    expect(reviewServiceMock.reject).toHaveBeenCalledWith(
      10,
      'Missing details',
    );
    expect(
      fixture.nativeElement.querySelector('.cd-modal-card'),
    ).toBeNull();
    expect(fixture.nativeElement.textContent).toContain(
      'No campaigns waiting for review',
    );
  });

  it('should keep dialog open while busy and show error on failure', async () => {
    await setup();

    const pending = new Subject<CampaignResponse>();

    reviewServiceMock.reject.mockReturnValueOnce(
      pending.asObservable(),
    );

    click('button.btn-danger');
    enterReason('Bad');
    click('.cd-modal-card button.btn-danger');

    const backdrop: HTMLElement =
      fixture.nativeElement.querySelector('.cd-modal-backdrop');

    backdrop.click();
    fixture.detectChanges();

    expect(
      fixture.nativeElement.querySelector('.cd-modal-card'),
    ).not.toBeNull();

    pending.error(
      new HttpErrorResponse({
        status: 409,
        error: { detail: 'Already reviewed' },
      }),
    );

    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain(
      'Already reviewed',
    );
    expect(
      reviewServiceMock.getPendingReview,
    ).toHaveBeenCalledTimes(2);
  });

  it('should support pagination Next and Previous buttons', async () => {
    await setup();
    showTwoPages();

    click('button[aria-label="Go to next page"]');

    expect(
      reviewServiceMock.getPendingReview,
    ).toHaveBeenLastCalledWith(2, 10);

    click('button[aria-label="Go to previous page"]');

    expect(
      reviewServiceMock.getPendingReview,
    ).toHaveBeenLastCalledWith(1, 10);
  });

  it('should step back to page 1 after approving the last item on page 2', async () => {
    await setup();
    showTwoPages();

    click('button[aria-label="Go to next page"]');
    click('button.btn-success');
    click('.cd-modal-card button.btn-success');

    expect(
      reviewServiceMock.getPendingReview,
    ).toHaveBeenLastCalledWith(1, 10);
  });

  it('should translate the table and approval dialog without approving', async () => {
    await setup();

    const i18n = TestBed.inject(LanguageService);

    i18n.lang.set('ar');
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent;

    expect(text).toContain('تاريخ التقديم');
    expect(text).toContain('التعليم');
    expect(text).toContain('قيد المراجعة');
    expect(text).toContain(sampleCampaign.title);

    click('button.btn-success');

    expect(fixture.nativeElement.textContent).toContain(
      'الموافقة على الحملة',
    );
    expect(fixture.nativeElement.textContent).toContain(
      'تأكيد الموافقة',
    );
    expect(reviewServiceMock.approve).not.toHaveBeenCalled();

    i18n.lang.set('en');
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain(
      'Approve Campaign',
    );
  });

  it('should submit the original rejection reason while using Arabic', async () => {
    await setup();

    TestBed.inject(LanguageService).lang.set('ar');
    fixture.detectChanges();

    click('button.btn-danger');

    expect(fixture.nativeElement.textContent).toContain(
      'رفض الحملة',
    );

    const field: HTMLTextAreaElement =
      fixture.nativeElement.querySelector(
        '.cd-modal-card textarea',
      );

    expect(field.placeholder).toBe('أدخل السبب (مطلوب)...');

    reviewServiceMock.getPendingReview.mockReturnValueOnce(
      of(pageResult([])),
    );

    enterReason('  تفاصيل الحملة غير مكتملة  ');
    click('.cd-modal-card button.btn-danger');

    expect(reviewServiceMock.reject).toHaveBeenCalledWith(
      10,
      'تفاصيل الحملة غير مكتملة',
    );
  });

  it('should translate pagination without changing page requests', async () => {
    await setup();
    showTwoPages();

    TestBed.inject(LanguageService).lang.set('ar');
    fixture.detectChanges();

    click('button[aria-label="الانتقال إلى الصفحة التالية"]');

    expect(
      reviewServiceMock.getPendingReview,
    ).toHaveBeenLastCalledWith(2, 10);

    click('button[aria-label="الانتقال إلى الصفحة السابقة"]');

    expect(
      reviewServiceMock.getPendingReview,
    ).toHaveBeenLastCalledWith(1, 10);
  });
});