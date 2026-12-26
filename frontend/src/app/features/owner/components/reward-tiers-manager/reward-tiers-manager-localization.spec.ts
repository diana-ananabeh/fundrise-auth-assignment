import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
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
import type {
  CampaignDetailsResponse,
  CampaignDetailsTierResponse,
} from '../../../../core/models/campaign.models';
import { ToastService } from '../../../../core/toast/toast.service';
import { CampaignService } from '../../../campaigns/services/campaign.service';
import { OwnerRewardTierService } from '../../services/owner-reward-tier.service';
import { RewardTiersManagerComponent } from './reward-tiers-manager';

describe('Reward tiers manager localization', () => {
  let fixture: ComponentFixture<RewardTiersManagerComponent>;
  let component: RewardTiersManagerComponent;
  let language: LanguageService;

  let savedLanguage: string | null;
  let savedHtmlLanguage: string | null;
  let savedDirection: string | null;
  let showModalDescriptor: PropertyDescriptor | undefined;
  let closeDescriptor: PropertyDescriptor | undefined;

  const campaignsMock = { getDetails: vi.fn() };
  const tiersMock = {
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  };
  const toastMock = {
    showSuccess: vi.fn(),
    showError: vi.fn(),
    showInfo: vi.fn(),
  };

  const tier: CampaignDetailsTierResponse = {
    id: 10,
    title: 'Premium Supporter',
    description: 'Original reward description',
    minAmount: 1234567890123456.8,
    minAmountExact: '1234567890123456.78',
    limit: 10,
    claimedCount: 4,
    placesLeft: 6,
  };

  const details: CampaignDetailsResponse = {
    id: 42,
    title: 'School Garden',
    summary: 'Summary',
    story: 'Story',
    coverImageUrl: null,
    categoryId: 1,
    categoryName: 'Education',
    ownerName: 'Owner',
    ownerId: 7,
    goal: 1500,
    raisedAmount: 0,
    backersCount: 0,
    status: 'Draft',
    endDate: null,
    rewardTiers: [tier],
    updates: [],
    isFollowing: false,
    percentFunded: 0,
    daysLeft: null,
  };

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

    campaignsMock.getDetails.mockReset().mockReturnValue(of(details));
    tiersMock.create.mockReset().mockReturnValue(of({ id: 11 }));
    tiersMock.update.mockReset().mockReturnValue(of({ id: 10 }));
    tiersMock.delete.mockReset().mockReturnValue(of(undefined));

    toastMock.showSuccess.mockReset();
    toastMock.showError.mockReset();
    toastMock.showInfo.mockReset();

    await TestBed.configureTestingModule({
      imports: [RewardTiersManagerComponent],
      providers: [
        { provide: CampaignService, useValue: campaignsMock },
        { provide: OwnerRewardTierService, useValue: tiersMock },
        { provide: ToastService, useValue: toastMock },
      ],
    }).compileComponents();

    language = TestBed.inject(LanguageService);
    language.lang.set('en');

    fixture = TestBed.createComponent(RewardTiersManagerComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('campaignId', 42);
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
    restoreMethod('showModal', showModalDescriptor);
    restoreMethod('close', closeDescriptor);
  });

  function restoreAttribute(name: string, value: string | null): void {
    if (value === null) {
      document.documentElement.removeAttribute(name);
    } else {
      document.documentElement.setAttribute(name, value);
    }
  }

  function restoreMethod(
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

  it('translates the list and accessible labels without reloading or rounding money', () => {
    const originalTiers = component.tiers();

    language.lang.set('ar');
    settle();

    const root: HTMLElement = fixture.nativeElement;

    expect(root.textContent).toContain('مستويات المكافآت');
    expect(root.textContent).toContain('إضافة مستوى مكافأة');
    expect(root.textContent).toContain('Premium Supporter');
    expect(root.textContent).toContain('Original reward description');

    expect(root.querySelector('[data-testid="tier-min-amount"]')?.textContent)
      .toContain('$1,234,567,890,123,456.78');

    expect(
      root.querySelector('[data-testid="tier-progress"]')
        ?.getAttribute('aria-label'),
    ).toBe('المطالبات: 4 من أصل 10');

    expect(component.tiers()).toBe(originalTiers);
    expect(campaignsMock.getDetails).toHaveBeenCalledTimes(1);

    language.lang.set('en');
    settle();

    expect(root.textContent).toContain('Add reward tier');
    expect(campaignsMock.getDetails).toHaveBeenCalledTimes(1);
  });

  it('preserves editor values and claimed-limit warnings while switching language', () => {
    component.openEdit(component.tiers()[0]);
    component.form.controls.limit.setValue('3');
    settle();

    const values = component.form.getRawValue();

    language.lang.set('ar');
    settle();

    expect(component.editorTitle()).toBe('تعديل مستوى المكافأة');
    expect(component.form.getRawValue()).toEqual(values);
    expect(component.form.controls.minAmount.value)
      .toBe('1234567890123456.78');

    expect(fixture.nativeElement.textContent)
      .toContain('هذا الحد أقل من عدد المطالبات الحالية البالغ 4.');

    expect(component.form.controls.limit.valid).toBe(true);
    expect(tiersMock.update).not.toHaveBeenCalled();
    expect(campaignsMock.getDetails).toHaveBeenCalledTimes(1);
  });

  it('translates validation without changing the existing rules', () => {
    component.openCreate();
    language.lang.set('ar');

    component.form.controls.title.setValue('   ');
    expect(component.controlError('title')).toBe('هذا الحقل مطلوب.');

    component.form.controls.minAmount.setValue('10.123');
    expect(component.controlError('minAmount')).toBe(
      'يجب إدخال الحد الأدنى للمبلغ بصيغة مالية صحيحة وبحد أقصى منزلتين عشريتين.',
    );

    component.form.controls.limit.setValue('1.5');
    expect(component.controlError('limit')).toBe(
      'يجب أن يكون الحد الأقصى للمطالبات عددًا صحيحًا. اتركه فارغًا ليكون غير محدود.',
    );

    component.form.controls.limit.setValue('2147483648');
    expect(component.controlError('limit')).toBe(
      'لا يمكن أن يتجاوز الحد الأقصى للمطالبات 2,147,483,647.',
    );

    component.form.controls.limit.setValue('');
    component.form.controls.minAmount.setValue('1234567890123456.78');

    expect(component.form.controls.limit.valid).toBe(true);
    expect(component.form.controls.minAmount.valid).toBe(true);
  });

  it('creates a tier in Arabic using the exact amount and null unlimited value', () => {
    language.lang.set('ar');
    component.openCreate();

    component.form.patchValue({
      title: '  Original title  ',
      description: '  Original description  ',
      minAmount: '1234567890123456.78',
      limit: '',
    });

    component.onSubmit();
    settle();

    expect(tiersMock.create).toHaveBeenCalledWith(42, {
      title: 'Original title',
      description: 'Original description',
      minAmount: '1234567890123456.78',
      limit: null,
    });

    expect(toastMock.showSuccess)
      .toHaveBeenCalledWith('تمت إضافة مستوى المكافأة.');
  });

  it('translates an open delete dialog without sending a delete request', () => {
    component.requestDelete(component.tiers()[0]);
    settle();

    language.lang.set('ar');
    settle();

    expect(component.deleteMessage()).toContain('Premium Supporter');
    expect(component.deleteMessage()).toContain(
      'توجد بالفعل 4 مطالبات بهذه المكافأة',
    );
    expect(fixture.nativeElement.textContent)
      .toContain('حذف مستوى المكافأة');
    expect(component.deleteTarget()?.id).toBe(10);
    expect(tiersMock.delete).not.toHaveBeenCalled();
  });

  it('preserves a server refusal and keeps the claimed-tier delete dialog open', () => {
    language.lang.set('ar');

    const message = 'A reward tier with claimed pledges cannot be deleted.';

    tiersMock.delete.mockReturnValue(throwError(() =>
      new HttpErrorResponse({
        status: 409,
        error: { detail: message },
      }),
    ));

    component.requestDelete(component.tiers()[0]);
    component.confirmDelete();
    settle();

    expect(tiersMock.delete).toHaveBeenCalledWith(42, 10);
    expect(component.deleteError()).toBe(message);
    expect(component.deleteTarget()?.id).toBe(10);
    expect(component.deleting()).toBe(false);
  });

  it('keeps stale-list protection and typed values while using Arabic', () => {
    language.lang.set('ar');
    component.openCreate();

    component.form.patchValue({
      title: 'Kept title',
      description: 'Kept description',
      minAmount: '25',
      limit: '',
    });

    campaignsMock.getDetails.mockReturnValue(throwError(() =>
      new HttpErrorResponse({
        status: 500,
        error: { detail: 'Original refresh error.' },
      }),
    ));

    component.retryRefresh();
    settle();

    component.onSubmit();
    settle();

    expect(component.stale()).toBe(true);
    expect(component.formError()).toBe(
      'تعذّر تحديث مستويات المكافآت، وقد تكون البيانات غير محدّثة. أعد المحاولة قبل إجراء تغييرات.',
    );
    expect(component.form.controls.title.value).toBe('Kept title');
    expect(tiersMock.create).not.toHaveBeenCalled();

    expect(fixture.nativeElement.textContent).toContain(
      'الإضافة والتعديل والحذف متوقفة حتى ينجح تحديثها.',
    );
  });

  it('translates the read-only status without allowing changes to Live campaigns', () => {
    campaignsMock.getDetails.mockReturnValue(of({
      ...details,
      status: 'Live',
    }));

    component.retryRefresh();
    language.lang.set('ar');
    settle();

    expect(component.campaignStatus()).toBe('Live');
    expect(component.statusLabel(component.campaignStatus())).toBe('نشطة');
    expect(component.editable()).toBe(false);
    expect(component.canAdd()).toBe(false);
    expect(component.canMutate()).toBe(false);

    expect(fixture.nativeElement.textContent).toContain(
      'يمكن تعديل الحملات المسودة والمرفوضة فقط.',
    );
  });
});