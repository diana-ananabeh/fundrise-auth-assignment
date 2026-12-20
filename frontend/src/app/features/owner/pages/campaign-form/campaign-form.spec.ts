
import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  ActivatedRoute,
  ParamMap,
  Router,
  convertToParamMap,
  provideRouter,
} from '@angular/router';
import { BehaviorSubject, Observable, Subject, of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type {
  CampaignDetailsResponse,
  CampaignResponse,
} from '../../../../core/models/campaign.models';
import type { CategoryResponse } from '../../../../core/models/category.models';
import { ToastService } from '../../../../core/toast/toast.service';
import { CampaignService } from '../../../campaigns/services/campaign.service';
import { CategoryService } from '../../../campaigns/services/category.service';
import { OwnerCampaignService } from '../../services/owner-campaign.service';
import { OwnerRewardTierService } from '../../services/owner-reward-tier.service';
import { CampaignFormPage } from './campaign-form';

describe('CampaignFormPage', () => {
  let fixture: ComponentFixture<CampaignFormPage>;
  let component: CampaignFormPage;
  let routeParams: BehaviorSubject<ParamMap>;

  const campaignServiceMock = { getDetails: vi.fn() };
  const tierServiceMock = { create: vi.fn(), update: vi.fn(), delete: vi.fn() };

  const ownerServiceMock = {
    getById: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    uploadCover: vi.fn(),
  };

  const categoryServiceMock = {
    getAll: vi.fn(),
  };

  const routerMock = {
    navigate: vi.fn().mockResolvedValue(true),
  };

  const toastMock = {
    showSuccess: vi.fn(),
    showError: vi.fn(),
    showInfo: vi.fn(),
  };

  function campaign(
    overrides: Partial<CampaignResponse> = {}
  ): CampaignResponse {
    return {
      id: 42,
      title: 'School Garden',
      summary: 'A garden for the local school',
      story: 'Full story text',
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
      ...overrides,
    };
  }

  async function setup(
    params: Record<string, string> = {},
    getByIdResult?: Observable<CampaignResponse>
  ): Promise<void> {
    campaignServiceMock.getDetails.mockReset();
    campaignServiceMock.getDetails.mockReturnValue(
      of({
        id: 42,
        status: 'Draft',
        rewardTiers: [],
      } as unknown as CampaignDetailsResponse)
    );
    routeParams = new BehaviorSubject<ParamMap>(convertToParamMap(params));
    ownerServiceMock.getById.mockReset();
    ownerServiceMock.create.mockReset();
    ownerServiceMock.update.mockReset();
    ownerServiceMock.uploadCover.mockReset();
    categoryServiceMock.getAll.mockReset();
    routerMock.navigate.mockReset().mockResolvedValue(true);
    toastMock.showSuccess.mockReset();
    toastMock.showError.mockReset();

    categoryServiceMock.getAll.mockReturnValue(
      of([{ id: 1, name: 'Education' }] as CategoryResponse[])
    );

    if (getByIdResult) {
      ownerServiceMock.getById.mockReturnValue(getByIdResult);
    } else if (params['id']) {
      ownerServiceMock.getById.mockReturnValue(
        of(campaign({ id: Number(params['id']) }))
      );
    }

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
        { provide: Router, useValue: routerMock },
        { provide: OwnerCampaignService, useValue: ownerServiceMock },
        { provide: CategoryService, useValue: categoryServiceMock },
        { provide: ToastService, useValue: toastMock },
        // FE-18 reward tiers manager mounted on the edit page
        { provide: CampaignService, useValue: campaignServiceMock },
        { provide: OwnerRewardTierService, useValue: tierServiceMock },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(CampaignFormPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  it('opens the create form without loading a campaign', async () => {
    await setup();

    expect(component.mode()).toBe('create');
    expect(component.loadState()).toBe('ready');
    expect(component.isEditable()).toBe(true);
    expect(ownerServiceMock.getById).not.toHaveBeenCalled();
    expect(component.categories().length).toBe(1);
  });

  it('loads an existing Draft campaign for edit', async () => {
    await setup({ id: '42' });

    expect(component.mode()).toBe('edit');
    expect(component.campaignId()).toBe(42);
    expect(component.status()).toBe('Draft');
    expect(component.isEditable()).toBe(true);
    expect(component.form.controls.title.value).toBe('School Garden');
    expect(component.form.controls.goal.value).toBe('1500');
    expect(component.coverUrl()).toBe('/uploads/campaigns/a.jpg');
  });

  it('makes Live campaigns read-only', async () => {
    await setup({ id: '7' }, of(campaign({ id: 7, status: 'Live' })));

    expect(component.status()).toBe('Live');
    expect(component.isEditable()).toBe(false);
    expect(component.form.disabled).toBe(true);
  });

  it('keeps Rejected campaigns editable', async () => {
    await setup(
      { id: '8' },
      of(
        campaign({
          id: 8,
          status: 'Rejected',
          decisionReason: 'Needs clearer budget',
        })
      )
    );

    expect(component.status()).toBe('Rejected');
    expect(component.isEditable()).toBe(true);
    expect(component.form.disabled).toBe(false);
    expect(component.decisionReason()).toBe('Needs clearer budget');
  });

  it('shows forbidden without exposing data when the API returns 403', async () => {
    await setup(
      { id: '99' },
      throwError(
        () =>
          new HttpErrorResponse({
            status: 403,
            error: { detail: 'You are not allowed to view this campaign.' },
          })
      )
    );

    expect(component.loadState()).toBe('forbidden');
    expect(component.form.controls.title.value).toBe('');
    expect(component.coverUrl()).toBeNull();
  });

  it('blocks duration outside 7–60 on the client', async () => {
    await setup();

    component.form.patchValue({
      title: 'T',
      summary: 'S',
      story: 'Story',
      categoryId: 1,
      goal: '100',
      durationDays: 5,
    });

    component.form.markAllAsTouched();
    expect(component.form.controls.durationDays.invalid).toBe(true);

    component.form.controls.durationDays.setValue(61);
    expect(component.form.controls.durationDays.invalid).toBe(true);

    component.form.controls.durationDays.setValue(30);
    expect(component.form.controls.durationDays.valid).toBe(true);
  });

  it('requires goal greater than zero', async () => {
    await setup();

    component.form.controls.goal.setValue('0');
    component.form.controls.goal.markAsTouched();
    expect(component.form.controls.goal.invalid).toBe(true);

    component.form.controls.goal.setValue('0.00');
    expect(component.form.controls.goal.invalid).toBe(true);

    component.form.controls.goal.setValue('10');
    expect(component.form.controls.goal.valid).toBe(true);

    component.form.controls.goal.setValue('0.01');
    expect(component.form.controls.goal.valid).toBe(true);
  });

  it('rejects whitespace-only values for title, summary, and story', async () => {
    await setup();

    component.form.controls.title.setValue('   ');
    component.form.controls.title.markAsTouched();
    expect(component.form.controls.title.invalid).toBe(true);
    expect(component.controlError('title')).toBe('This field is required.');

    component.form.controls.summary.setValue('\t\n');
    component.form.controls.summary.markAsTouched();
    expect(component.form.controls.summary.invalid).toBe(true);

    component.form.controls.story.setValue('  ');
    component.form.controls.story.markAsTouched();
    expect(component.form.controls.story.invalid).toBe(true);

    component.form.controls.title.setValue('Valid title');
    expect(component.form.controls.title.valid).toBe(true);
  });

  it('rejects fractional duration values', async () => {
    await setup();

    component.form.controls.durationDays.setValue(14.5);
    component.form.controls.durationDays.markAsTouched();
    expect(component.form.controls.durationDays.invalid).toBe(true);
    expect(component.controlError('durationDays')).toContain('whole number');

    component.form.controls.durationDays.setValue(14);
    expect(component.form.controls.durationDays.valid).toBe(true);
  });

  it('validates monetary precision and the backend PrecisionScale limits', async () => {
    await setup();

    // Valid: two decimal places.
    component.form.controls.goal.setValue('10.12');
    expect(component.form.controls.goal.valid).toBe(true);

    // Valid: trailing zeroes do not increase effective precision.
    component.form.controls.goal.setValue('10.1200');
    expect(component.form.controls.goal.valid).toBe(true);

    // Valid: 16 integer digits and 2 decimal places.
    component.form.controls.goal.setValue('1234567890123456.78');
    expect(component.form.controls.goal.valid).toBe(true);

    // Invalid: more than 2 effective decimal places.
    component.form.controls.goal.setValue('10.123');
    expect(component.form.controls.goal.invalid).toBe(true);

    // Invalid: 17 integer digits.
    component.form.controls.goal.setValue('12345678901234567.89');
    expect(component.form.controls.goal.invalid).toBe(true);

    // Invalid: 17 integer digits without decimals.
    component.form.controls.goal.setValue('12345678901234567');
    expect(component.form.controls.goal.invalid).toBe(true);

    // Invalid: scientific notation is not accepted.
    component.form.controls.goal.setValue('1e3');
    expect(component.form.controls.goal.invalid).toBe(true);
  });

  it('creates a campaign and redirects to the edit page', async () => {
    await setup();

    ownerServiceMock.create.mockReturnValue(
      of(campaign({ id: 55, status: 'Draft', coverImageUrl: null }))
    );

    component.form.patchValue({
      title: 'New Campaign',
      summary: 'Summary text',
      story: 'A full story',
      categoryId: 1,
      goal: '500',
      durationDays: 14,
    });

    component.onSubmit();

    expect(ownerServiceMock.create).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'New Campaign',
        goal: '500',
        durationDays: 14,
        categoryId: 1,
      })
    );

    expect(routerMock.navigate).toHaveBeenCalledWith([
      '/owner/campaigns',
      55,
      'edit',
    ]);
  });

  it('uploads a cover and keeps the URL after a failed save', async () => {
    await setup();

    ownerServiceMock.uploadCover.mockReturnValue(
      of('/uploads/campaigns/kept.jpg')
    );

    ownerServiceMock.create.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 400,
            error: { detail: 'Category not found.' },
          })
      )
    );

    const file = new File(['x'], 'cover.png', { type: 'image/png' });
    const input = document.createElement('input');
    Object.defineProperty(input, 'files', { value: [file] });

    component.onCoverSelected({ target: input } as unknown as Event);

    expect(component.coverUrl()).toBe('/uploads/campaigns/kept.jpg');

    component.form.patchValue({
      title: 'T',
      summary: 'S',
      story: 'Story',
      categoryId: 1,
      goal: '100',
      durationDays: 14,
    });

    component.onSubmit();

    expect(component.coverUrl()).toBe('/uploads/campaigns/kept.jpg');
    expect(component.formError()).toContain('Category not found');
  });

  it('shows the API message when cover upload fails', async () => {
    await setup();

    ownerServiceMock.uploadCover.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 400,
            error: 'Only jpg, jpeg, png and webp are allowed.',
          })
      )
    );

    const file = new File(['x'], 'cover.gif', { type: 'image/gif' });
    const input = document.createElement('input');
    Object.defineProperty(input, 'files', { value: [file] });

    component.onCoverSelected({ target: input } as unknown as Event);

    expect(component.formError()).toContain('jpg');
    expect(toastMock.showError).toHaveBeenCalled();
  });

  it('updates an editable campaign', async () => {
    await setup({ id: '42' });

    ownerServiceMock.update.mockReturnValue(
      of(campaign({ title: 'Updated Title' }))
    );

    component.form.patchValue({ title: 'Updated Title' });
    component.onSubmit();

    expect(ownerServiceMock.update).toHaveBeenCalledWith(
      42,
      expect.objectContaining({
        title: 'Updated Title',
        goal: '1500',
      })
    );

    expect(toastMock.showSuccess).toHaveBeenCalled();
  });

  it('prevents save and upload on non-editable campaigns', async () => {
    await setup({ id: '7' }, of(campaign({ id: 7, status: 'Live' })));

    expect(component.isEditable()).toBe(false);

    component.form.patchValue({
      title: 'Hacked',
      summary: 'S',
      story: 'Story',
      categoryId: 1,
      goal: '100',
      durationDays: 14,
    });

    component.onSubmit();

    expect(ownerServiceMock.update).not.toHaveBeenCalled();
    expect(ownerServiceMock.create).not.toHaveBeenCalled();

    const file = new File(['x'], 'cover.png', { type: 'image/png' });
    const input = document.createElement('input');
    Object.defineProperty(input, 'files', { value: [file] });

    component.onCoverSelected({ target: input } as unknown as Event);

    expect(ownerServiceMock.uploadCover).not.toHaveBeenCalled();
  });

  it('blocks duplicate save requests while saving is pending', async () => {
    await setup();

    const create$ = new Subject<CampaignResponse>();
    ownerServiceMock.create.mockReturnValue(create$.asObservable());

    component.form.patchValue({
      title: 'New Campaign',
      summary: 'Summary text',
      story: 'A full story',
      categoryId: 1,
      goal: '500',
      durationDays: 14,
    });

    component.onSubmit();

    expect(ownerServiceMock.create).toHaveBeenCalledTimes(1);
    expect(component.saving()).toBe(true);
    expect(component.form.disabled).toBe(true);

    component.onSubmit();
    expect(ownerServiceMock.create).toHaveBeenCalledTimes(1);

    create$.next(campaign({ id: 55, status: 'Draft', coverImageUrl: null }));
    create$.complete();
  });

  it('blocks cover upload while a save is pending', async () => {
    await setup();

    const create$ = new Subject<CampaignResponse>();
    ownerServiceMock.create.mockReturnValue(create$.asObservable());

    component.form.patchValue({
      title: 'New Campaign',
      summary: 'Summary text',
      story: 'A full story',
      categoryId: 1,
      goal: '500',
      durationDays: 14,
    });

    component.onSubmit();
    expect(component.saving()).toBe(true);

    const file = new File(['x'], 'cover.png', { type: 'image/png' });
    const input = document.createElement('input');
    Object.defineProperty(input, 'files', { value: [file] });

    component.onCoverSelected({ target: input } as unknown as Event);

    expect(ownerServiceMock.uploadCover).not.toHaveBeenCalled();

    create$.complete();
  });

  it('blocks duplicate upload requests while uploading is pending', async () => {
    await setup();

    const upload$ = new Subject<string>();
    ownerServiceMock.uploadCover.mockReturnValue(upload$.asObservable());

    const file = new File(['x'], 'cover.png', { type: 'image/png' });
    const input = document.createElement('input');
    Object.defineProperty(input, 'files', { value: [file] });

    component.onCoverSelected({ target: input } as unknown as Event);

    expect(ownerServiceMock.uploadCover).toHaveBeenCalledTimes(1);
    expect(component.uploading()).toBe(true);

    component.onCoverSelected({ target: input } as unknown as Event);
    expect(ownerServiceMock.uploadCover).toHaveBeenCalledTimes(1);

    upload$.next('/uploads/campaigns/x.jpg');
    upload$.complete();
  });

  it('ignores stale save responses after a route change', async () => {
    await setup({ id: '42' });

    const update$ = new Subject<CampaignResponse>();
    ownerServiceMock.update.mockReturnValue(update$.asObservable());

    ownerServiceMock.getById.mockReturnValue(
      of(campaign({ id: 99, title: 'Other Campaign', status: 'Draft' }))
    );

    component.form.patchValue({ title: 'Stale Title' });
    component.onSubmit();

    expect(component.saving()).toBe(true);

    routeParams.next(convertToParamMap({ id: '99' }));
    fixture.detectChanges();

    expect(component.campaignId()).toBe(99);
    expect(component.form.controls.title.value).toBe('Other Campaign');

    update$.next(campaign({ id: 42, title: 'Stale Title Applied' }));
    update$.complete();

    expect(component.campaignId()).toBe(99);
    expect(component.form.controls.title.value).toBe('Other Campaign');
  });

  it('ignores stale upload responses after a route change', async () => {
    await setup({ id: '42' });

    const upload$ = new Subject<string>();
    ownerServiceMock.uploadCover.mockReturnValue(upload$.asObservable());

    ownerServiceMock.getById.mockReturnValue(
      of(
        campaign({
          id: 99,
          title: 'Other Campaign',
          coverImageUrl: '/uploads/campaigns/other.jpg',
          status: 'Draft',
        })
      )
    );

    const file = new File(['x'], 'cover.png', { type: 'image/png' });
    const input = document.createElement('input');
    Object.defineProperty(input, 'files', { value: [file] });

    component.onCoverSelected({ target: input } as unknown as Event);
    expect(component.uploading()).toBe(true);

    routeParams.next(convertToParamMap({ id: '99' }));
    fixture.detectChanges();

    expect(component.coverUrl()).toBe('/uploads/campaigns/other.jpg');

    upload$.next('/uploads/campaigns/stale.jpg');
    upload$.complete();

    expect(component.coverUrl()).toBe('/uploads/campaigns/other.jpg');
  });

  it('preserves form values after a failed update', async () => {
    await setup({ id: '42' });

    ownerServiceMock.update.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 400,
            error: { detail: 'Category not found.' },
          })
      )
    );

    component.form.patchValue({
      title: 'Kept Title',
      summary: 'Kept Summary',
      story: 'Kept Story',
      categoryId: 1,
      goal: '250',
      durationDays: 21,
    });

    component.onSubmit();

    expect(component.form.controls.title.value).toBe('Kept Title');
    expect(component.form.controls.summary.value).toBe('Kept Summary');
    expect(component.form.controls.story.value).toBe('Kept Story');
    expect(component.form.controls.goal.value).toBe('250');
    expect(component.form.controls.durationDays.value).toBe(21);
    expect(component.formError()).toContain('Category not found');
    expect(component.form.disabled).toBe(false);
    expect(component.saving()).toBe(false);
  });

  it('re-enables the form before applying server field errors', async () => {
    await setup({ id: '42' });

    ownerServiceMock.update.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 400,
            error: {
              detail: 'One or more validation errors occurred.',
              errors: {
                Title: ['Campaign title is required.'],
                Goal: ['Campaign goal must have a valid monetary format.'],
              },
            },
          })
      )
    );

    component.form.patchValue({
      title: 'Server Rejected Title',
      summary: 'Summary text',
      story: 'Story text',
      categoryId: 1,
      goal: '100',
      durationDays: 14,
    });

    component.onSubmit();

    expect(component.form.disabled).toBe(false);
    expect(component.saving()).toBe(false);

    expect(component.form.controls.title.errors?.['server']).toBe(
      'Campaign title is required.'
    );

    expect(component.form.controls.goal.errors?.['server']).toBe(
      'Campaign goal must have a valid monetary format.'
    );

    expect(component.controlError('title')).toBe('Campaign title is required.');
    expect(component.controlError('goal')).toBe(
      'Campaign goal must have a valid monetary format.'
    );

    expect(component.formError()).toContain('validation errors');
  });

  it('keeps server field errors after a failed create (form re-enabled once)', async () => {
    await setup();

    ownerServiceMock.create.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 400,
            error: {
              detail: 'One or more validation errors occurred.',
              errors: {
                Title: ['Campaign title is required.'],
                Goal: ['Campaign goal must have a valid monetary format.'],
              },
            },
          })
      )
    );

    component.form.patchValue({
      title: 'Server Rejected Title',
      summary: 'Summary text',
      story: 'Story text',
      categoryId: 1,
      goal: '100',
      durationDays: 14,
    });

    component.onSubmit();

    // finalize() runs after the error handler; it must not wipe server errors.
    expect(component.saving()).toBe(false);
    expect(component.form.disabled).toBe(false);
    expect(component.form.controls.title.errors?.['server']).toBe(
      'Campaign title is required.'
    );
    expect(component.form.controls.goal.errors?.['server']).toBe(
      'Campaign goal must have a valid monetary format.'
    );
    expect(component.controlInvalid('goal')).toBe(true);
  });

  it('clears a server error when the user edits that field', async () => {
    await setup({ id: '42' });

    ownerServiceMock.update.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 400,
            error: { errors: { Title: ['Campaign title is required.'] } },
          })
      )
    );

    component.onSubmit();
    expect(component.form.controls.title.errors?.['server']).toBeTruthy();

    component.form.controls.title.setValue('Fixed title');
    expect(component.form.controls.title.valid).toBe(true);
  });

  it('keeps goal as an exact string from the text input to the API request', async () => {
    await setup();

    ownerServiceMock.create.mockReturnValue(
      of(campaign({ id: 56, status: 'Draft', coverImageUrl: null }))
    );

    const goalInput = fixture.nativeElement.querySelector(
      '#cf-goal'
    ) as HTMLInputElement;

    // A number input would coerce this to 1234567890123456.8.
    expect(goalInput.type).toBe('text');

    goalInput.value = '1234567890123456.78';
    goalInput.dispatchEvent(new Event('input'));

    expect(component.form.controls.goal.value).toBe('1234567890123456.78');

    component.form.patchValue({
      title: 'Big goal',
      summary: 'Summary',
      story: 'Story',
      categoryId: 1,
      durationDays: 30,
    });

    component.onSubmit();

    expect(ownerServiceMock.create).toHaveBeenCalledWith(
      expect.objectContaining({ goal: '1234567890123456.78' })
    );
  });

  it('rejects malformed and non-positive goal text', async () => {
    await setup();

    const goal = component.form.controls.goal;

    for (const bad of ['-5', '10.', '.5', '1,000', '1e3', '1E3', '10 0', 'abc', '   ']) {
      goal.setValue(bad);
      expect(goal.invalid, `"${bad}" should be invalid`).toBe(true);
    }

    for (const zero of ['0', '0.0', '000.00']) {
      goal.setValue(zero);
      expect(goal.invalid, `"${zero}" should be invalid`).toBe(true);
      expect(component.controlError('goal')).toBe(
        'Campaign goal must be greater than zero.'
      );
    }

    for (const good of ['0.01', '10.1200', '0001.5', '9999999999999999.99']) {
      goal.setValue(good);
      expect(goal.valid, `"${good}" should be valid`).toBe(true);
    }

    goal.setValue('10000000000000000');
    expect(goal.invalid).toBe(true);
    expect(component.controlError('goal')).toBe(
      'Campaign goal must have a valid monetary format.'
    );
  });

  it('loads a numeric API goal into the form as plain decimal text', async () => {
    await setup({ id: '42' }, of(campaign({ goal: 1234.5 })));
    expect(component.form.controls.goal.value).toBe('1234.5');

    ownerServiceMock.getById.mockReturnValue(
      of(campaign({ id: 43, goal: 1e21 }))
    );
    routeParams.next(convertToParamMap({ id: '43' }));
    fixture.detectChanges();

    expect(component.campaignId()).toBe(43);
    expect(component.form.controls.goal.value).not.toMatch(/e/i);
  });

  it('resets goal to an empty string when returning to the create route', async () => {
    await setup({ id: '42' });
    expect(component.form.controls.goal.value).toBe('1500');

    routeParams.next(convertToParamMap({}));
    fixture.detectChanges();

    expect(component.mode()).toBe('create');
    expect(component.form.controls.goal.value).toBe('');
    expect(component.coverUrl()).toBeNull();
  });

  describe('FE-18 reward tiers manager integration', () => {
    it('mounts the reward tiers manager on edit with the campaign id', async () => {
      await setup({ id: '42' });
      fixture.detectChanges();

      const host = fixture.nativeElement as HTMLElement;
      const slot = host.querySelector('#reward-tiers-slot');

      expect(slot).not.toBeNull();
      expect(slot?.getAttribute('data-campaign-id')).toBe('42');
      expect(slot?.querySelector('app-reward-tiers-manager')).not.toBeNull();
      expect(campaignServiceMock.getDetails).toHaveBeenCalledWith(42, {
        skipErrorToast: true,
        exactMoney: true,
      });
    });

    it('does not mount the manager on the create form', async () => {
      await setup();
      fixture.detectChanges();

      const host = fixture.nativeElement as HTMLElement;

      expect(host.querySelector('app-reward-tiers-manager')).toBeNull();
      expect(campaignServiceMock.getDetails).not.toHaveBeenCalled();
    });

    it('still mounts the manager (read-only is decided by the API status) for a non-editable campaign', async () => {
      await setup({ id: '42' }, of(campaign({ id: 42, status: 'Live' })));
      fixture.detectChanges();

      const host = fixture.nativeElement as HTMLElement;

      expect(host.querySelector('app-reward-tiers-manager')).not.toBeNull();
    });
  });
});
