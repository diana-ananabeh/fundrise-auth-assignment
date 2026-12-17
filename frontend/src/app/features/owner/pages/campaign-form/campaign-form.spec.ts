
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

import type { CampaignResponse } from '../../../../core/models/campaign.models';
import type { CategoryResponse } from '../../../../core/models/category.models';
import { ToastService } from '../../../../core/toast/toast.service';
import { CategoryService } from '../../../campaigns/services/category.service';
import { OwnerCampaignService } from '../../services/owner-campaign.service';
import { CampaignFormPage } from './campaign-form';

describe('CampaignFormPage', () => {
  let fixture: ComponentFixture<CampaignFormPage>;
  let component: CampaignFormPage;
  let routeParams: BehaviorSubject<ParamMap>;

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
      ...overrides,
    };
  }

  async function setup(
    params: Record<string, string> = {},
    getByIdResult?: Observable<CampaignResponse>
  ): Promise<void> {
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
      goal: 100,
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
    component.form.controls.goal.setValue(0);
    component.form.controls.goal.markAsTouched();
    expect(component.form.controls.goal.invalid).toBe(true);

    component.form.controls.goal.setValue(10);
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

  it('rejects goals with invalid monetary precision', async () => {
    await setup();

    // More than 2 decimal places
    component.form.controls.goal.setValue(10.123);
    component.form.controls.goal.markAsTouched();
    expect(component.form.controls.goal.invalid).toBe(true);
    expect(component.controlError('goal')).toContain('monetary');

    // Valid 2 decimal places
    component.form.controls.goal.setValue(10.12);
    expect(component.form.controls.goal.valid).toBe(true);

    // Valid: exactly 18 significant digits
    component.form.controls.goal.setValue(1234567890123456.78);
    expect(component.form.controls.goal.valid).toBe(true);

    // Invalid: more than 18 significant digits.
    // Pass a string to test the validator before JavaScript Number conversion.
    component.form.controls.goal.setValue(
      '12345678901234567.89' as unknown as number
    );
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
      goal: 500,
      durationDays: 14,
    });
    component.onSubmit();

    expect(ownerServiceMock.create).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'New Campaign',
        goal: 500,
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
      goal: 100,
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
      expect.objectContaining({ title: 'Updated Title' })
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
      goal: 100,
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
      goal: 500,
      durationDays: 14,
    });

    component.onSubmit();
    expect(ownerServiceMock.create).toHaveBeenCalledTimes(1);
    expect(component.saving()).toBe(true);
    expect(component.form.disabled).toBe(true);

    // Second submit while pending must be ignored.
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
      goal: 500,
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

    // Navigate to a different campaign while the update is still in flight.
    routeParams.next(convertToParamMap({ id: '99' }));
    fixture.detectChanges();

    expect(component.campaignId()).toBe(99);
    expect(component.form.controls.title.value).toBe('Other Campaign');

    // Late response for campaign 42 must not overwrite campaign 99.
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
      goal: 250,
      durationDays: 21,
    });
    component.onSubmit();

    expect(component.form.controls.title.value).toBe('Kept Title');
    expect(component.form.controls.summary.value).toBe('Kept Summary');
    expect(component.form.controls.story.value).toBe('Kept Story');
    expect(component.form.controls.goal.value).toBe(250);
    expect(component.form.controls.durationDays.value).toBe(21);
    expect(component.formError()).toContain('Category not found');
    expect(component.form.disabled).toBe(false);
    expect(component.saving()).toBe(false);
  });
});
