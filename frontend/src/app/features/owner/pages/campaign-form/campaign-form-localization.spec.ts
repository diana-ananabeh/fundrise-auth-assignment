import { HttpErrorResponse } from '@angular/common/http';
import { Component, input } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  ActivatedRoute,
  ParamMap,
  Router,
  convertToParamMap,
  provideRouter,
} from '@angular/router';
import { BehaviorSubject, of, throwError } from 'rxjs';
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
import { CategoryService } from '../../../campaigns/services/category.service';
import { RewardTiersManagerComponent } from '../../components/reward-tiers-manager/reward-tiers-manager';
import { OwnerCampaignService } from '../../services/owner-campaign.service';
import { CampaignFormPage } from './campaign-form';

@Component({
  selector: 'app-reward-tiers-manager',
  standalone: true,
  template: '',
})
class RewardTiersStubComponent {
  readonly campaignId = input.required<number>();
}

describe('Campaign form localization', () => {
  let fixture: ComponentFixture<CampaignFormPage>;
  let component: CampaignFormPage;
  let language: LanguageService;
  let routeParams: BehaviorSubject<ParamMap>;

  let savedLanguage: string | null;
  let savedHtmlLanguage: string | null;
  let savedDirection: string | null;

  const ownerMock = {
    getById: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    uploadCover: vi.fn(),
  };

  const categoriesMock = { getAll: vi.fn() };

  const toastMock = {
    showSuccess: vi.fn(),
    showError: vi.fn(),
    showInfo: vi.fn(),
  };

  const campaign: CampaignResponse = {
    id: 42,
    title: 'School Garden',
    summary: 'Original summary',
    story: 'Original story',
    categoryId: 1,
    goal: 1500,
    durationDays: 30,
    coverImageUrl: '/uploads/campaigns/a.jpg',
    status: 'Draft',
    createdAt: '2026-01-01T00:00:00Z',
    submittedAt: null,
    launchedAt: null,
    endDate: null,
    decisionReason: null,
    raisedAmount: 0,
    backersCount: 0,
    categoryName: 'Education',
    percentFunded: 0,
  };

  beforeEach(async () => {
    savedLanguage = localStorage.getItem('fundrise_lang');
    savedHtmlLanguage = document.documentElement.getAttribute('lang');
    savedDirection = document.documentElement.getAttribute('dir');

    localStorage.setItem('fundrise_lang', 'en');

    routeParams = new BehaviorSubject<ParamMap>(
      convertToParamMap({}),
    );

    ownerMock.getById.mockReset().mockReturnValue(of(campaign));
    ownerMock.create.mockReset().mockReturnValue(of(campaign));
    ownerMock.update.mockReset().mockReturnValue(of(campaign));
    ownerMock.uploadCover.mockReset().mockReturnValue(
      of('/uploads/campaigns/new.jpg'),
    );

    categoriesMock.getAll.mockReset().mockReturnValue(of([
      { id: 1, name: 'Education' },
    ]));

    toastMock.showSuccess.mockReset();
    toastMock.showError.mockReset();
    toastMock.showInfo.mockReset();

    await TestBed.configureTestingModule({
      imports: [CampaignFormPage],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: {
            paramMap: routeParams.asObservable(),
            snapshot: {
              get paramMap() {
                return routeParams.value;
              },
            },
          },
        },
        { provide: OwnerCampaignService, useValue: ownerMock },
        { provide: CategoryService, useValue: categoriesMock },
        { provide: ToastService, useValue: toastMock },
      ],
    })
      .overrideComponent(CampaignFormPage, {
        remove: {
          imports: [RewardTiersManagerComponent],
        },
        add: {
          imports: [RewardTiersStubComponent],
        },
      })
      .compileComponents();

    vi.spyOn(TestBed.inject(Router), 'navigate')
      .mockResolvedValue(true);

    language = TestBed.inject(LanguageService);
    language.lang.set('en');

    fixture = TestBed.createComponent(CampaignFormPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    TestBed.resetTestingModule();
    vi.restoreAllMocks();

    if (savedLanguage === null) {
      localStorage.removeItem('fundrise_lang');
    } else {
      localStorage.setItem('fundrise_lang', savedLanguage);
    }

    restoreAttribute('lang', savedHtmlLanguage);
    restoreAttribute('dir', savedDirection);
  });

  function restoreAttribute(name: string, value: string | null): void {
    if (value === null) {
      document.documentElement.removeAttribute(name);
    } else {
      document.documentElement.setAttribute(name, value);
    }
  }

  function fillValidForm(): void {
    component.form.patchValue({
      title: '  Original title  ',
      summary: 'Original summary',
      story: 'Original story',
      categoryId: 1,
      goal: '1234567890123456.78',
      durationDays: 30,
    });
  }

  it('translates the form without changing its values or reloading categories', () => {
    fillValidForm();
    const values = component.form.getRawValue();

    language.lang.set('ar');
    fixture.detectChanges();

    const root: HTMLElement = fixture.nativeElement;

    expect(root.textContent).toContain('هدف التمويل (USD)');
    expect(root.textContent).toContain('إنشاء مسودة');
    expect(root.textContent).toContain('التعليم');
    expect(component.pageTitle()).toBe('إنشاء حملة');

    expect(component.form.getRawValue()).toEqual(values);
    expect(component.form.controls.goal.value)
      .toBe('1234567890123456.78');

    expect(categoriesMock.getAll).toHaveBeenCalledTimes(1);
    expect(ownerMock.getById).not.toHaveBeenCalled();
    expect(ownerMock.create).not.toHaveBeenCalled();

    language.lang.set('en');
    fixture.detectChanges();

    expect(component.pageTitle()).toBe('Create campaign');
    expect(component.form.getRawValue()).toEqual(values);
  });

  it('translates local validation while preserving the validation rules', () => {
    language.lang.set('ar');

    component.form.controls.title.setValue('   ');
    expect(component.controlError('title')).toBe('هذا الحقل مطلوب.');

    component.form.controls.title.setValue('x'.repeat(201));
    expect(component.controlError('title'))
      .toBe('الحد الأقصى 200 حرفًا.');

    component.form.controls.goal.setValue('10.123');
    expect(component.controlError('goal'))
      .toBe('يجب إدخال هدف التمويل بصيغة مالية صحيحة.');

    component.form.controls.goal.setValue('0');
    expect(component.controlError('goal'))
      .toBe('يجب أن يكون هدف التمويل أكبر من صفر.');

    component.form.controls.durationDays.setValue(7.5);
    expect(component.controlError('durationDays'))
      .toBe('يجب أن تكون مدة الحملة عددًا صحيحًا من الأيام.');

    component.form.controls.durationDays.setValue(61);
    expect(component.controlError('durationDays'))
      .toBe('يجب أن تكون مدة الحملة بين 7 و60 يومًا.');

    component.form.controls.goal.setValue('1234567890123456.78');
    expect(component.form.controls.goal.valid).toBe(true);

    language.lang.set('en');
    expect(component.controlError('durationDays'))
      .toBe('Campaign duration must be between 7 and 60 days.');
  });

  it('preserves the exact goal and original request fields when saving in Arabic', () => {
    language.lang.set('ar');
    fillValidForm();

    component.onSubmit();

    expect(ownerMock.create).toHaveBeenCalledWith({
      title: 'Original title',
      summary: 'Original summary',
      story: 'Original story',
      categoryId: 1,
      goal: '1234567890123456.78',
      durationDays: 30,
      coverImageUrl: null,
    });

    expect(TestBed.inject(Router).navigate).toHaveBeenCalledWith([
      '/owner/campaigns',
      42,
      'edit',
    ]);

    expect(toastMock.showSuccess)
      .toHaveBeenCalledWith('تم إنشاء الحملة كمسودة.');
  });

  it('preserves backend field errors and entered values in Arabic', () => {
    language.lang.set('ar');
    fillValidForm();

    ownerMock.create.mockReturnValue(throwError(() =>
      new HttpErrorResponse({
        status: 400,
        error: {
          detail: 'Original server detail.',
          errors: {
            Title: ['Original server field error.'],
          },
        },
      }),
    ));

    const values = component.form.getRawValue();

    component.onSubmit();

    expect(component.formError()).toBe('Original server detail.');
    expect(component.controlError('title'))
      .toBe('Original server field error.');
    expect(component.form.getRawValue()).toEqual(values);
    expect(component.form.disabled).toBe(false);
    expect(component.saving()).toBe(false);
  });

  it('translates the upload notification and preserves the uploaded file and URL', () => {
    language.lang.set('ar');

    const file = new File(['image'], 'cover.png', {
      type: 'image/png',
    });
    const input = document.createElement('input');
    input.type = 'file';

    Object.defineProperty(input, 'files', {
      value: [file],
    });

    component.onCoverSelected({
      target: input,
    } as unknown as Event);

    expect(ownerMock.uploadCover).toHaveBeenCalledWith(file);
    expect(component.coverUrl()).toBe('/uploads/campaigns/new.jpg');
    expect(toastMock.showSuccess)
      .toHaveBeenCalledWith('تم رفع صورة الغلاف.');
  });

  it('translates read-only status without enabling a Live campaign', () => {
    ownerMock.getById.mockReturnValue(of({
      ...campaign,
      status: 'Live',
    }));

    routeParams.next(convertToParamMap({ id: '42' }));

    language.lang.set('ar');
    fixture.detectChanges();

    expect(component.status()).toBe('Live');
    expect(component.statusLabel(component.status())).toBe('نشطة');
    expect(component.form.disabled).toBe(true);
    expect(component.isEditable()).toBe(false);

    expect(fixture.nativeElement.textContent)
      .toContain('يمكن تعديل الحملات المسودة والمرفوضة فقط.');

    component.onSubmit();

    expect(ownerMock.update).not.toHaveBeenCalled();
  });
});