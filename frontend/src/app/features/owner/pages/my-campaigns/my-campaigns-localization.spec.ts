import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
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
import { CampaignService } from '../../../campaigns/services/campaign.service';
import { OwnerCampaignService } from '../../services/owner-campaign.service';
import { MyCampaignsPage } from './my-campaigns';

describe('My campaigns localization', () => {
  let fixture: ComponentFixture<MyCampaignsPage>;
  let component: MyCampaignsPage;
  let language: LanguageService;

  let savedLanguage: string | null;
  let savedHtmlLanguage: string | null;
  let savedDirection: string | null;

  let showModalDescriptor: PropertyDescriptor | undefined;
  let closeDescriptor: PropertyDescriptor | undefined;

  const ownerMock = {
    getMine: vi.fn(),
    submit: vi.fn(),
    resubmit: vi.fn(),
  };
  const campaignMock = { getDetails: vi.fn() };
  const toastMock = {
    showSuccess: vi.fn(),
    showError: vi.fn(),
    showInfo: vi.fn(),
  };

  const draft: CampaignResponse = {
    id: 1,
    title: 'Community Garden',
    summary: 'Original campaign summary',
    story: 'Original story',
    categoryId: 1,
    goal: 1500,
    durationDays: 30,
    coverImageUrl: null,
    status: 'Draft',
    createdAt: '2026-11-01T10:00:00Z',
    submittedAt: null,
    launchedAt: null,
    endDate: null,
    decisionReason: null,
    raisedAmount: 0,
    backersCount: 0,
    categoryName: 'Education',
    percentFunded: 0,
  };

  function paged(items: CampaignResponse[]) {
    return {
      items,
      totalCount: items.length,
      page: 1,
      pageSize: 10,
      totalPages: items.length ? 1 : 0,
    };
  }

  function settle(): void {
    fixture.detectChanges();
    fixture.detectChanges();
  }

  beforeEach(async () => {
    savedLanguage = localStorage.getItem('fundrise_lang');
    savedHtmlLanguage = document.documentElement.getAttribute('lang');
    savedDirection = document.documentElement.getAttribute('dir');

    localStorage.setItem('fundrise_lang', 'en');

    showModalDescriptor = Object.getOwnPropertyDescriptor(
      HTMLDialogElement.prototype,
      'showModal',
    );
    closeDescriptor = Object.getOwnPropertyDescriptor(
      HTMLDialogElement.prototype,
      'close',
    );

    Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
      configurable: true,
      writable: true,
      value: function (this: HTMLDialogElement): void {
        this.setAttribute('open', '');
      },
    });

    Object.defineProperty(HTMLDialogElement.prototype, 'close', {
      configurable: true,
      writable: true,
      value: function (this: HTMLDialogElement): void {
        this.removeAttribute('open');
      },
    });

    ownerMock.getMine.mockReset().mockReturnValue(of(paged([draft])));
    ownerMock.submit.mockReset();
    ownerMock.resubmit.mockReset();

    campaignMock.getDetails.mockReset().mockReturnValue(of({
      id: draft.id,
      status: draft.status,
      rewardTiers: [{ id: 10 }],
    }));

    toastMock.showSuccess.mockReset();
    toastMock.showError.mockReset();
    toastMock.showInfo.mockReset();

    await TestBed.configureTestingModule({
      imports: [MyCampaignsPage],
      providers: [
        provideRouter([]),
        { provide: OwnerCampaignService, useValue: ownerMock },
        { provide: CampaignService, useValue: campaignMock },
        { provide: ToastService, useValue: toastMock },
      ],
    }).compileComponents();

    language = TestBed.inject(LanguageService);
    language.lang.set('en');

    fixture = TestBed.createComponent(MyCampaignsPage);
    component = fixture.componentInstance;
    settle();
  });

  afterEach(() => {
    TestBed.resetTestingModule();

    if (savedLanguage === null) {
      localStorage.removeItem('fundrise_lang');
    } else {
      localStorage.setItem('fundrise_lang', savedLanguage);
    }

    restoreAttribute('lang', savedHtmlLanguage);
    restoreAttribute('dir', savedDirection);

    restoreDialogMethod('showModal', showModalDescriptor);
    restoreDialogMethod('close', closeDescriptor);
  });

  function restoreAttribute(name: string, value: string | null): void {
    if (value === null) {
      document.documentElement.removeAttribute(name);
    } else {
      document.documentElement.setAttribute(name, value);
    }
  }

  function restoreDialogMethod(
    name: string,
    descriptor: PropertyDescriptor | undefined,
  ): void {
    if (descriptor) {
      Object.defineProperty(
        HTMLDialogElement.prototype,
        name,
        descriptor,
      );
    } else {
      Reflect.deleteProperty(HTMLDialogElement.prototype, name);
    }
  }

  it('translates the table and dates without changing campaign data or reloading', () => {
    const originalItems = component.items();
    const requests = ownerMock.getMine.mock.calls.length;
    const tierRequests = campaignMock.getDetails.mock.calls.length;

    language.lang.set('ar');
    settle();

    const root: HTMLElement = fixture.nativeElement;

    expect(root.textContent).toContain('حملة جديدة');
    expect(root.textContent).toContain('التمويل');
    expect(root.textContent).toContain('Community Garden');
    expect(root.textContent).toContain('Original campaign summary');
    expect(root.textContent).toContain('التعليم');

    const expectedDate = new Intl.DateTimeFormat('ar-JO', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    }).format(new Date(draft.createdAt));

    expect(root.textContent).toContain(expectedDate);
    expect(component.items()).toBe(originalItems);
    expect(ownerMock.getMine).toHaveBeenCalledTimes(requests);
    expect(campaignMock.getDetails).toHaveBeenCalledTimes(tierRequests);

    language.lang.set('en');
    settle();

    expect(root.textContent).toContain('New campaign');
    expect(component.items()[0].status).toBe('Draft');
  });

  it('translates an open confirmation without submitting the campaign', () => {
    component.askConfirmation(component.items()[0]);
    settle();

    expect(component.confirmTitle()).toBe('Submit campaign for review');

    language.lang.set('ar');
    settle();

    expect(component.confirmTitle()).toBe('إرسال الحملة للمراجعة');
    expect(component.confirmMessage()).toContain('Community Garden');
    expect(component.confirmText()).toBe('إرسال');
    expect(component.confirm()).toEqual({ id: 1, action: 'submit' });
    expect(ownerMock.submit).not.toHaveBeenCalled();
    expect(ownerMock.resubmit).not.toHaveBeenCalled();
  });

  it('submits the original campaign ID in Arabic and preserves the API status', () => {
    language.lang.set('ar');
    settle();

    ownerMock.submit.mockReturnValue(of({
      ...draft,
      status: 'PendingReview',
    }));

    component.askConfirmation(component.items()[0]);
    component.confirmAction();
    settle();

    expect(ownerMock.submit).toHaveBeenCalledWith(draft.id);
    expect(component.items()[0].status).toBe('PendingReview');
    expect(component.confirm()).toBeNull();
    expect(toastMock.showSuccess).toHaveBeenCalledWith(
      'أُرسلت "Community Garden" وهي الآن بانتظار المراجعة.',
    );
  });

  it('translates action feedback while preserving the original server message', () => {
    language.lang.set('ar');
    settle();

    const detail = 'Original server validation message.';

    ownerMock.submit.mockReturnValue(throwError(() =>
      new HttpErrorResponse({
        status: 500,
        error: { detail },
      }),
    ));

    component.askConfirmation(component.items()[0]);
    component.confirmAction();
    settle();

    expect(component.feedback()?.title)
      .toBe('تعذّر إرسال "Community Garden"');
    expect(component.feedback()?.message).toBe(detail);
    expect(component.items()[0].status).toBe('Draft');
  });

  it('keeps closed campaign totals historical in Arabic', () => {
    component.items.set([{
      ...draft,
      status: 'Cancelled',
      raisedAmount: 400,
      backersCount: 2,
      percentFunded: 26.67,
      decisionReason: 'Original cancellation reason',
    }]);

    language.lang.set('ar');
    settle();

    const root: HTMLElement = fixture.nativeElement;

    expect(root.textContent).toContain('هذا إجمالي تاريخي');
    expect(root.textContent).toContain('التبرعات خاضعة للاسترداد');
    expect(root.textContent).toContain('Original cancellation reason');
    expect(root.querySelector('app-progress-bar')).toBeNull();

    expect(component.items()[0].raisedAmount).toBe(400);
    expect(component.items()[0].status).toBe('Cancelled');
  });
});