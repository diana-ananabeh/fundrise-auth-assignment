import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Observable, Subject, of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type {
  CampaignDetailsResponse,
  CampaignDetailsTierResponse,
} from '../../../../core/models/campaign.models';
import type { CampaignStatus } from '../../../../core/models/campaign-status';
import { ToastService } from '../../../../core/toast/toast.service';
import { CampaignService } from '../../../campaigns/services/campaign.service';
import { OwnerRewardTierService } from '../../services/owner-reward-tier.service';
import {
  MAX_REWARD_TIERS,
  RewardTiersManagerComponent,
} from './reward-tiers-manager';

const CAMPAIGN_ID = 42;

function tier(
  id: number,
  overrides: Partial<CampaignDetailsTierResponse> = {}
): CampaignDetailsTierResponse {
  return {
    id,
    title: `Tier ${id}`,
    description: `Description ${id}`,
    minAmount: 25,
    limit: null,
    claimedCount: 0,
    placesLeft: null,
    ...overrides,
  };
}

function details(
  tiers: CampaignDetailsTierResponse[],
  status: CampaignStatus = 'Draft'
): CampaignDetailsResponse {
  return {
    id: CAMPAIGN_ID,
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
    status,
    endDate: null,
    rewardTiers: tiers,
    updates: [],
    isFollowing: false,
    percentFunded: 0,
    daysLeft: null,
  };
}

function problem(
  status: number,
  detail: string,
  errors?: Record<string, string[]>
): HttpErrorResponse {
  return new HttpErrorResponse({
    status,
    error: { status, detail, ...(errors ? { errors } : {}) },
  });
}

describe('RewardTiersManagerComponent', () => {
  let fixture: ComponentFixture<RewardTiersManagerComponent>;
  let component: RewardTiersManagerComponent;

  const campaignServiceMock = { getDetails: vi.fn() };
  const tierServiceMock = {
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  };
  const toastMock = {
    showSuccess: vi.fn(),
    showError: vi.fn(),
    showInfo: vi.fn(),
  };

  beforeEach(() => {
    // jsdom does not implement <dialog>.showModal()/close().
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
  });

  afterEach(() => {
    Reflect.deleteProperty(HTMLDialogElement.prototype, 'showModal');
    Reflect.deleteProperty(HTMLDialogElement.prototype, 'close');
  });

  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const q = <T extends HTMLElement>(selector: string): T | null =>
    root().querySelector<T>(selector);
  const qa = <T extends HTMLElement>(selector: string): T[] =>
    Array.from(root().querySelectorAll<T>(selector));

  function settle(): void {
    fixture.detectChanges();
    fixture.detectChanges();
  }

  async function setup(
    detailsResult: Observable<CampaignDetailsResponse> = of(
      details([tier(1), tier(2), tier(3)])
    ),
    campaignId = CAMPAIGN_ID
  ): Promise<void> {
    campaignServiceMock.getDetails.mockReset();
    tierServiceMock.create.mockReset();
    tierServiceMock.update.mockReset();
    tierServiceMock.delete.mockReset();
    toastMock.showSuccess.mockReset();
    toastMock.showError.mockReset();

    campaignServiceMock.getDetails.mockReturnValue(detailsResult);

    await TestBed.configureTestingModule({
      imports: [RewardTiersManagerComponent],
      providers: [
        { provide: CampaignService, useValue: campaignServiceMock },
        { provide: OwnerRewardTierService, useValue: tierServiceMock },
        { provide: ToastService, useValue: toastMock },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(RewardTiersManagerComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('campaignId', campaignId);
    settle();
  }

  function fillForm(values: {
    title?: string;
    description?: string;
    minAmount?: string;
    limit?: string;
  }): void {
    component.form.patchValue(values);
    component.form.markAllAsTouched();
  }

  function submitValid(extra: { limit?: string } = {}): void {
    fillForm({
      title: 'Supporter',
      description: 'A thank you',
      minAmount: '25',
      ...extra,
    });
    component.onSubmit();
    settle();
  }

  describe('loading from the campaign details API', () => {
    it('loads tiers with GET details for the given campaignId', async () => {
      await setup();

      expect(campaignServiceMock.getDetails).toHaveBeenCalledTimes(1);
      expect(campaignServiceMock.getDetails).toHaveBeenCalledWith(
        CAMPAIGN_ID,
        { skipErrorToast: true, exactMoney: true }
      );
      expect(component.loadState()).toBe('ready');
      expect(component.tiers().length).toBe(3);
      expect(qa('.rt-item').length).toBe(3);
    });

    it('shows a loading state until the details arrive', async () => {
      const pending$ = new Subject<CampaignDetailsResponse>();
      await setup(pending$.asObservable());

      expect(component.loadState()).toBe('loading');
      expect(q('app-state-message')?.textContent).toContain(
        'Loading reward tiers'
      );
      expect(q('[data-testid="add-tier"]')).toBeNull();

      pending$.next(details([tier(1)]));
      settle();

      expect(component.loadState()).toBe('ready');
      expect(qa('.rt-item').length).toBe(1);
    });

    it('shows an empty state when the campaign has no tiers', async () => {
      await setup(of(details([])));

      expect(q('.rt-list')?.children.length).toBe(0);
      expect(root().textContent).toContain('No reward tiers yet');
      expect(q('[data-testid="tier-count"]')?.textContent?.trim()).toBe('0/5');
    });

    it('shows an error state with retry when loading fails', async () => {
      await setup(throwError(() => problem(500, 'Server exploded.')));

      expect(component.loadState()).toBe('error');
      expect(root().textContent).toContain('Server exploded.');

      campaignServiceMock.getDetails.mockReturnValue(of(details([tier(1)])));
      q<HTMLButtonElement>('app-state-message button')?.click();
      settle();

      expect(component.loadState()).toBe('ready');
      expect(qa('.rt-item').length).toBe(1);
    });

    it('shows forbidden and not-found without exposing tiers', async () => {
      await setup(throwError(() => problem(403, 'Not your campaign.')));
      expect(component.loadState()).toBe('forbidden');
      expect(root().textContent).toContain('Not your campaign.');
      expect(qa('.rt-item').length).toBe(0);
    });

    it('shows not-found for a missing campaign', async () => {
      await setup(throwError(() => problem(404, 'Campaign not found.')));
      expect(component.loadState()).toBe('not-found');
    });

    it('emits the loaded tiers', async () => {
      campaignServiceMock.getDetails.mockReset();
      const emitted: number[] = [];

      campaignServiceMock.getDetails.mockReturnValue(
        of(details([tier(1), tier(2)]))
      );

      await TestBed.configureTestingModule({
        imports: [RewardTiersManagerComponent],
        providers: [
          { provide: CampaignService, useValue: campaignServiceMock },
          { provide: OwnerRewardTierService, useValue: tierServiceMock },
          { provide: ToastService, useValue: toastMock },
        ],
      }).compileComponents();

      fixture = TestBed.createComponent(RewardTiersManagerComponent);
      fixture.componentInstance.tiersChanged.subscribe((list) =>
        emitted.push(list.length)
      );
      fixture.componentRef.setInput('campaignId', CAMPAIGN_ID);
      settle();

      expect(emitted).toEqual([2]);
    });
  });

  describe('display', () => {
    it('shows total count, claimed count, limit and minimum amount', async () => {
      await setup(
        of(
          details([
            tier(1, { claimedCount: 4, limit: 10, placesLeft: 6, minAmount: 25 }),
            tier(2, { claimedCount: 0, limit: null }),
            tier(3, { claimedCount: 12, minAmount: 99.5 }),
          ])
        )
      );

      expect(q('[data-testid="tier-count"]')?.textContent?.trim()).toBe('3/5');

      const claimed = qa('[data-testid="tier-claimed"]').map((e) =>
        e.textContent?.trim()
      );
      expect(claimed).toEqual(['4 claimed', '0 claimed', '12 claimed']);

      const limits = qa('[data-testid="tier-limit"]').map((e) =>
        e.textContent?.replace(/\s+/g, ' ').trim()
      );
      expect(limits[0]).toContain('10');
      expect(limits[0]).toContain('6 left');
      expect(limits[1]).toContain('Unlimited');

      const amounts = qa('[data-testid="tier-min-amount"]').map((e) =>
        e.textContent?.trim()
      );
      expect(amounts[0]).toBe('$25.00');
      expect(amounts[2]).toBe('$99.50');
    });

    it('renders no description line when the tier has none', async () => {
      await setup(of(details([tier(1, { description: '' })])));

      expect(q('.rt-item__description')).toBeNull();
    });
  });

  describe('maximum of 5 tiers', () => {
    it('enables Add below the cap', async () => {
      await setup(of(details([tier(1), tier(2), tier(3), tier(4)])));

      expect(
        q<HTMLButtonElement>('[data-testid="add-tier"]')?.disabled
      ).toBe(false);
    });

    it('disables Add when the campaign already has 5 tiers', async () => {
      await setup(
        of(details([tier(1), tier(2), tier(3), tier(4), tier(5)]))
      );

      expect(MAX_REWARD_TIERS).toBe(5);
      expect(q('[data-testid="tier-count"]')?.textContent?.trim()).toBe('5/5');
      expect(
        q<HTMLButtonElement>('[data-testid="add-tier"]')?.disabled
      ).toBe(true);
      expect(q('[data-testid="limit-note"]')).not.toBeNull();

      component.openCreate();
      settle();
      expect(component.editor()).toBeNull();
    });

    it('shows the actual backend message when the API rejects an extra tier', async () => {
      await setup(of(details([tier(1), tier(2), tier(3), tier(4)])));

      tierServiceMock.create.mockReturnValue(
        throwError(() =>
          problem(400, 'A campaign cannot have more than 5 reward tiers.')
        )
      );
      // After the refusal the component re-syncs and now sees 5 tiers.
      campaignServiceMock.getDetails.mockReturnValue(
        of(details([tier(1), tier(2), tier(3), tier(4), tier(5)]))
      );

      component.openCreate();
      settle();
      submitValid();

      expect(q('[data-testid="form-error"]')?.textContent).toContain(
        'A campaign cannot have more than 5 reward tiers.'
      );
      expect(component.tiers().length).toBe(5);
      expect(
        q<HTMLButtonElement>('[data-testid="add-tier"]')?.disabled
      ).toBe(true);
    });
  });

  describe('campaign status rules (Draft and Rejected only)', () => {
    it.each(['Draft', 'Rejected'] as CampaignStatus[])(
      'allows add, edit and delete for %s',
      async (status) => {
        await setup(of(details([tier(1)], status)));

        expect(component.editable()).toBe(true);
        expect(
          q<HTMLButtonElement>('[data-testid="add-tier"]')?.disabled
        ).toBe(false);
        expect(q('[data-testid="edit-tier"]')).not.toBeNull();
        expect(q('[data-testid="delete-tier"]')).not.toBeNull();
        expect(q('[data-testid="read-only-note"]')).toBeNull();
      }
    );

    it.each([
      'PendingReview',
      'Live',
      'Successful',
      'Failed',
      'Cancelled',
    ] as CampaignStatus[])('is read-only for %s', async (status) => {
      await setup(of(details([tier(1)], status)));

      expect(component.editable()).toBe(false);
      expect(
        q<HTMLButtonElement>('[data-testid="add-tier"]')?.disabled
      ).toBe(true);
      expect(q('[data-testid="edit-tier"]')).toBeNull();
      expect(q('[data-testid="delete-tier"]')).toBeNull();
      expect(q('[data-testid="read-only-note"]')?.textContent).toContain(
        status
      );

      component.openCreate();
      component.openEdit(component.tiers()[0]);
      component.requestDelete(component.tiers()[0]);

      expect(component.editor()).toBeNull();
      expect(component.deleteTarget()).toBeNull();
    });

    it('closes the editor and shows the backend message when the status changed under the owner', async () => {
      await setup(of(details([tier(1)], 'Draft')));

      tierServiceMock.create.mockReturnValue(
        throwError(() =>
          problem(
            400,
            'Only Draft or Rejected campaigns can be edited. Current status: PendingReview.'
          )
        )
      );
      campaignServiceMock.getDetails.mockReturnValue(
        of(details([tier(1)], 'PendingReview'))
      );

      component.openCreate();
      settle();
      submitValid();

      expect(component.editable()).toBe(false);
      expect(component.editor()).toBeNull();
      expect(toastMock.showError).toHaveBeenCalledWith(
        expect.stringContaining('Only Draft or Rejected campaigns')
      );
      expect(q('[data-testid="read-only-note"]')).not.toBeNull();
    });
  });

  describe('form validation', () => {
    beforeEach(async () => {
      await setup();
      component.openCreate();
      settle();
    });

    it('requires a title and ignores whitespace-only titles', () => {
      const title = component.form.controls.title;

      title.setValue('');
      expect(title.invalid).toBe(true);

      title.setValue('   ');
      title.markAsTouched();
      expect(title.invalid).toBe(true);
      expect(component.controlError('title')).toBe('This field is required.');

      title.setValue('Gold backer');
      expect(title.valid).toBe(true);
    });

    it('keeps the description optional', () => {
      const description = component.form.controls.description;

      description.setValue('');
      expect(description.valid).toBe(true);

      description.setValue('x'.repeat(1001));
      expect(description.invalid).toBe(true);
    });

    it('requires a minimum amount greater than zero', () => {
      const amount = component.form.controls.minAmount;

      for (const bad of ['', '   ', '0', '0.00', '-5', 'abc', '1e3']) {
        amount.setValue(bad);
        expect(amount.invalid, `"${bad}" should be invalid`).toBe(true);
      }

      amount.setValue('0');
      amount.markAsTouched();
      expect(component.controlError('minAmount')).toBe(
        'Minimum amount must be greater than zero.'
      );

      for (const good of ['0.01', '25', '10.50', '10.1200']) {
        amount.setValue(good);
        expect(amount.valid, `"${good}" should be valid`).toBe(true);
      }
    });

    it('rejects more than 2 effective decimals or 16 integer digits', () => {
      const amount = component.form.controls.minAmount;

      amount.setValue('10.123');
      expect(amount.invalid).toBe(true);

      amount.setValue('12345678901234567');
      expect(amount.invalid).toBe(true);

      amount.setValue('1234567890123456.78');
      expect(amount.valid).toBe(true);
    });

    it('treats a blank maximum claims as unlimited', () => {
      const limit = component.form.controls.limit;

      limit.setValue('');
      expect(limit.valid).toBe(true);

      limit.setValue('   ');
      expect(limit.valid).toBe(true);
    });

    it('accepts positive whole numbers for maximum claims', () => {
      const limit = component.form.controls.limit;

      for (const good of ['1', '25', '007', '2147483647']) {
        limit.setValue(good);
        expect(limit.valid, `"${good}" should be valid`).toBe(true);
      }
    });

    it('rejects zero, negative values and decimals for maximum claims', () => {
      const limit = component.form.controls.limit;
      limit.markAsTouched();

      for (const bad of ['0', '00', '-1', '-3.5', '1.5', '0.5', '1e2', 'abc']) {
        limit.setValue(bad);
        expect(limit.invalid, `"${bad}" should be invalid`).toBe(true);
      }

      limit.setValue('0');
      expect(component.controlError('limit')).toContain('greater than zero');

      limit.setValue('1.5');
      expect(component.controlError('limit')).toContain('whole number');

      limit.setValue('2147483648');
      expect(limit.invalid).toBe(true);
    });

    it('does not call the API when the form is invalid', () => {
      fillForm({ title: '', minAmount: '0', limit: '0' });
      component.onSubmit();

      expect(tierServiceMock.create).not.toHaveBeenCalled();
      expect(component.formError()).toBe('Please fix the highlighted fields.');
    });

    it('shows the validation message under the field in the DOM', () => {
      fillForm({ title: 'Tier', minAmount: '25', limit: '-2' });
      settle();

      expect(q('#rt-limit')?.classList.contains('is-invalid')).toBe(true);
      expect(q('#rt-limit + .invalid-feedback')?.textContent).toContain(
        'greater than zero'
      );
      expect(
        q<HTMLButtonElement>('[data-testid="save-tier"]')?.disabled
      ).toBe(true);
    });
  });

  describe('add', () => {
    it('creates a tier, closes the editor and reloads from the details API', async () => {
      await setup(of(details([tier(1)])));

      tierServiceMock.create.mockReturnValue(of({ id: 9 }));
      campaignServiceMock.getDetails.mockReturnValue(
        of(details([tier(1), tier(9, { title: 'Supporter' })]))
      );

      component.openCreate();
      settle();
      expect(q('form.rt-editor')).not.toBeNull();

      submitValid({ limit: '10' });

      expect(tierServiceMock.create).toHaveBeenCalledWith(CAMPAIGN_ID, {
        title: 'Supporter',
        description: 'A thank you',
        minAmount: '25',
        limit: 10,
      });
      expect(toastMock.showSuccess).toHaveBeenCalledWith('Reward tier added.');
      expect(component.editor()).toBeNull();
      expect(campaignServiceMock.getDetails).toHaveBeenCalledTimes(2);
      expect(component.tiers().length).toBe(2);
      expect(q('[data-testid="tier-count"]')?.textContent?.trim()).toBe('2/5');
    });

    it('sends null for a blank maximum claims and an empty string for no description', async () => {
      await setup(of(details([])));
      tierServiceMock.create.mockReturnValue(of({ id: 9 }));

      component.openCreate();
      settle();
      fillForm({ title: ' Free tier ', description: '  ', minAmount: '5.50', limit: '' });
      component.onSubmit();

      expect(tierServiceMock.create).toHaveBeenCalledWith(CAMPAIGN_ID, {
        title: 'Free tier',
        description: '',
        minAmount: '5.50',
        limit: null,
      });
    });

    it('sends minAmount as an exact string, never a rounded number', async () => {
      await setup(of(details([])));
      tierServiceMock.create.mockReturnValue(of({ id: 9 }));

      component.openCreate();
      settle();
      fillForm({ title: 'Big', minAmount: '1234567890123456.78' });
      component.onSubmit();

      expect(tierServiceMock.create).toHaveBeenCalledWith(
        CAMPAIGN_ID,
        expect.objectContaining({ minAmount: '1234567890123456.78' })
      );
    });

    it('keeps the typed values and shows the backend message after a failure', async () => {
      await setup(of(details([])));
      tierServiceMock.create.mockReturnValue(
        throwError(() => problem(403, 'You are not allowed to add reward tiers to this campaign.'))
      );

      component.openCreate();
      settle();
      submitValid();

      expect(component.editor()).not.toBeNull();
      expect(component.form.controls.title.value).toBe('Supporter');
      expect(q('[data-testid="form-error"]')?.textContent).toContain(
        'You are not allowed to add reward tiers'
      );
      expect(component.saving()).toBe(false);
    });

    it('maps API field errors onto the right controls and keeps them (server errors regression)', async () => {
      await setup(of(details([])));
      tierServiceMock.create.mockReturnValue(
        throwError(() =>
          problem(400, 'Validation failed', {
            Title: ['Reward tier title is required.'],
            Description: ['Reward tier description is required.'],
            MinAmount: ['Minimum amount must be greater than zero.'],
            Limit: ['Limit must be greater than zero.'],
          })
        )
      );

      component.openCreate();
      settle();
      submitValid();

      const c = component.form.controls;
      expect(c.title.errors?.['server']).toBe('Reward tier title is required.');
      expect(c.description.errors?.['server']).toBe(
        'Reward tier description is required.'
      );
      expect(c.minAmount.errors?.['server']).toBe(
        'Minimum amount must be greater than zero.'
      );
      expect(c.limit.errors?.['server']).toBe('Limit must be greater than zero.');

      expect(q('#rt-description + .invalid-feedback')?.textContent).toContain(
        'Reward tier description is required.'
      );
      expect(q('#rt-limit + .invalid-feedback')?.textContent).toContain(
        'Limit must be greater than zero.'
      );

      // Still there after another change-detection pass.
      settle();
      expect(c.description.errors?.['server']).toBeTruthy();
      expect(component.saving()).toBe(false);
    });

    it('clears a server error as soon as the user edits that field', async () => {
      await setup(of(details([])));
      tierServiceMock.create.mockReturnValue(
        throwError(() =>
          problem(400, 'Validation failed', { Title: ['Reward tier title is required.'] })
        )
      );

      component.openCreate();
      settle();
      submitValid();
      expect(component.form.controls.title.errors?.['server']).toBeTruthy();

      component.form.controls.title.setValue('Fixed');
      expect(component.form.controls.title.valid).toBe(true);
    });

    it('blocks duplicate submits while a save is pending', async () => {
      await setup(of(details([])));
      const create$ = new Subject<{ id: number }>();
      tierServiceMock.create.mockReturnValue(create$.asObservable());

      component.openCreate();
      settle();
      submitValid();

      expect(component.saving()).toBe(true);
      expect(q<HTMLButtonElement>('[data-testid="save-tier"]')?.disabled).toBe(true);
      expect(q<HTMLFieldSetElement>('.rt-editor fieldset')?.disabled).toBe(true);

      component.onSubmit();
      expect(tierServiceMock.create).toHaveBeenCalledTimes(1);

      create$.next({ id: 3 });
      create$.complete();
    });

    it('lets the owner cancel without calling the API', async () => {
      await setup();

      component.openCreate();
      settle();
      fillForm({ title: 'Draft idea' });
      component.cancelEditor();
      settle();

      expect(component.editor()).toBeNull();
      expect(tierServiceMock.create).not.toHaveBeenCalled();

      component.openCreate();
      expect(component.form.controls.title.value).toBe('');
    });

    it('allows only one editor at a time', async () => {
      await setup();

      component.openCreate();
      settle();

      expect(
        q<HTMLButtonElement>('[data-testid="add-tier"]')?.disabled
      ).toBe(true);
      expect(
        qa<HTMLButtonElement>('[data-testid="edit-tier"]').every((b) => b.disabled)
      ).toBe(true);
    });
  });

  describe('edit', () => {
    it('opens the form prefilled with the tier values', async () => {
      await setup(
        of(details([tier(1, { title: 'Gold', description: 'Shiny', minAmount: 99.5, limit: 8 }), tier(2)]))
      );

      component.openEdit(component.tiers()[0]);
      settle();

      expect(component.form.getRawValue()).toEqual({
        title: 'Gold',
        description: 'Shiny',
        minAmount: '99.5',
        limit: '8',
      });
      expect(
        q('[data-tier-id="1"] form.rt-editor')
      ).not.toBeNull();
      expect(q('[data-tier-id="2"] form.rt-editor')).toBeNull();
    });

    it('prefills a blank maximum claims for an unlimited tier', async () => {
      await setup(of(details([tier(1, { limit: null })])));

      component.openEdit(component.tiers()[0]);

      expect(component.form.controls.limit.value).toBe('');
    });

    it('updates the tier with the right ids and reloads', async () => {
      await setup(of(details([tier(1), tier(2)])));

      tierServiceMock.update.mockReturnValue(of({ id: 2 }));
      campaignServiceMock.getDetails.mockReturnValue(
        of(details([tier(1), tier(2, { title: 'Renamed' })]))
      );

      component.openEdit(component.tiers()[1]);
      settle();
      fillForm({ title: 'Renamed', minAmount: '30', limit: '' });
      component.onSubmit();
      settle();

      expect(tierServiceMock.update).toHaveBeenCalledWith(CAMPAIGN_ID, 2, {
        title: 'Renamed',
        description: 'Description 2',
        minAmount: '30',
        limit: null,
      });
      expect(toastMock.showSuccess).toHaveBeenCalledWith('Reward tier saved.');
      expect(component.editor()).toBeNull();
      expect(qa('.rt-item')[1].textContent).toContain('Renamed');
    });

    it('shows the actual backend message when a claimed tier cannot be edited', async () => {
      await setup(of(details([tier(1, { claimedCount: 3, limit: 5, placesLeft: 2 })])));

      tierServiceMock.update.mockReturnValue(
        throwError(() =>
          problem(409, 'A reward tier with claimed pledges cannot be changed.')
        )
      );

      component.openEdit(component.tiers()[0]);
      settle();
      fillForm({ minAmount: '50' });
      component.onSubmit();
      settle();

      expect(q('[data-testid="form-error"]')?.textContent).toContain(
        'A reward tier with claimed pledges cannot be changed.'
      );
      expect(component.editor()).not.toBeNull();
      expect(component.form.controls.minAmount.value).toBe('50');
    });

    it('lets claimed tiers reach the backend instead of blocking them in the UI', async () => {
      await setup(of(details([tier(1, { claimedCount: 3 })])));

      expect(
        q<HTMLButtonElement>('[data-testid="edit-tier"]')?.disabled
      ).toBe(false);
      expect(
        q<HTMLButtonElement>('[data-testid="delete-tier"]')?.disabled
      ).toBe(false);
    });
  });

  describe('delete', () => {
    it('asks for confirmation and does not delete on cancel', async () => {
      await setup();

      component.requestDelete(component.tiers()[0]);
      settle();

      expect(component.deleteTarget()?.id).toBe(1);
      expect(q('app-confirm-dialog')?.textContent).toContain('Tier 1');

      component.cancelDelete();
      settle();

      expect(component.deleteTarget()).toBeNull();
      expect(tierServiceMock.delete).not.toHaveBeenCalled();
    });

    it('deletes after confirmation and reloads from the details API', async () => {
      await setup();

      tierServiceMock.delete.mockReturnValue(of(undefined));
      campaignServiceMock.getDetails.mockReturnValue(
        of(details([tier(2), tier(3)]))
      );

      component.requestDelete(component.tiers()[0]);
      component.confirmDelete();
      settle();

      expect(tierServiceMock.delete).toHaveBeenCalledWith(CAMPAIGN_ID, 1);
      expect(toastMock.showSuccess).toHaveBeenCalledWith('Reward tier deleted.');
      expect(component.deleteTarget()).toBeNull();
      expect(component.tiers().map((t) => t.id)).toEqual([2, 3]);
      expect(q('[data-testid="tier-count"]')?.textContent?.trim()).toBe('2/5');
    });

    it('keeps the dialog open and shows the backend message for a claimed tier', async () => {
      await setup(of(details([tier(1, { claimedCount: 2 }), tier(2)])));

      tierServiceMock.delete.mockReturnValue(
        throwError(() =>
          problem(409, 'A reward tier with claimed pledges cannot be deleted.')
        )
      );

      component.requestDelete(component.tiers()[0]);
      component.confirmDelete();
      settle();

      expect(component.deleteTarget()?.id).toBe(1);
      expect(component.deleteError()).toBe(
        'A reward tier with claimed pledges cannot be deleted.'
      );
      expect(q('app-confirm-dialog .alert-danger')?.textContent).toContain(
        'A reward tier with claimed pledges cannot be deleted.'
      );
      expect(component.tiers().length).toBe(2);
      expect(component.deleting()).toBe(false);
    });

    it('shows the backend message when delete is refused by campaign status', async () => {
      await setup();

      tierServiceMock.delete.mockReturnValue(
        throwError(() =>
          problem(400, 'Only Draft or Rejected campaigns can be edited. Current status: Live.')
        )
      );
      campaignServiceMock.getDetails.mockReturnValue(of(details([tier(1), tier(2), tier(3)], 'Live')));

      component.requestDelete(component.tiers()[0]);
      component.confirmDelete();
      settle();

      // The refresh shows the campaign is no longer editable, so the dialog
      // closes and the backend's own message is shown as a toast instead.
      expect(component.editable()).toBe(false);
      expect(component.deleteTarget()).toBeNull();
      expect(toastMock.showError).toHaveBeenCalledWith(
        expect.stringContaining('Only Draft or Rejected')
      );
    });

    it('blocks duplicate delete requests while one is pending', async () => {
      await setup();
      const delete$ = new Subject<void>();
      tierServiceMock.delete.mockReturnValue(delete$.asObservable());

      component.requestDelete(component.tiers()[0]);
      component.confirmDelete();
      component.confirmDelete();

      expect(tierServiceMock.delete).toHaveBeenCalledTimes(1);
      expect(component.deleting()).toBe(true);

      component.cancelDelete();
      expect(component.deleteTarget()).not.toBeNull();

      delete$.next();
      delete$.complete();
    });
  });

  describe('refresh and campaign changes', () => {
    it('keeps the list and offers a retry when the refresh after a save fails', async () => {
      await setup(of(details([tier(1)])));

      tierServiceMock.create.mockReturnValue(of({ id: 9 }));
      campaignServiceMock.getDetails.mockReturnValue(
        throwError(() => problem(500, 'Could not refresh.'))
      );

      component.openCreate();
      settle();
      submitValid();

      expect(component.loadState()).toBe('ready');
      expect(component.tiers().length).toBe(1);
      expect(q('[data-testid="list-error"]')?.textContent).toContain(
        'Could not refresh.'
      );

      campaignServiceMock.getDetails.mockReturnValue(
        of(details([tier(1), tier(9)]))
      );
      component.retryRefresh();
      settle();

      expect(component.tiers().length).toBe(2);
      expect(q('[data-testid="list-error"]')).toBeNull();
    });

    it('reloads and resets the editor when the campaignId changes', async () => {
      await setup(of(details([tier(1)])));

      component.openCreate();
      settle();
      fillForm({ title: 'Half typed' });

      campaignServiceMock.getDetails.mockReturnValue(
        of(details([tier(5), tier(6)]))
      );
      fixture.componentRef.setInput('campaignId', 99);
      settle();

      expect(campaignServiceMock.getDetails).toHaveBeenLastCalledWith(99, {
        skipErrorToast: true,
        exactMoney: true,
      });
      expect(component.editor()).toBeNull();
      expect(component.form.controls.title.value).toBe('');
      expect(component.tiers().map((t) => t.id)).toEqual([5, 6]);
    });

    it('ignores a stale details response after the campaignId changes', async () => {
      const first$ = new Subject<CampaignDetailsResponse>();
      await setup(first$.asObservable());

      campaignServiceMock.getDetails.mockReturnValue(of(details([tier(7)])));
      fixture.componentRef.setInput('campaignId', 99);
      settle();

      first$.next(details([tier(1), tier(2)]));
      settle();

      expect(component.tiers().map((t) => t.id)).toEqual([7]);
    });

    it('ignores a stale save response after the campaignId changes', async () => {
      await setup(of(details([tier(1)])));
      const create$ = new Subject<{ id: number }>();
      tierServiceMock.create.mockReturnValue(create$.asObservable());

      component.openCreate();
      settle();
      submitValid();
      expect(component.saving()).toBe(true);

      campaignServiceMock.getDetails.mockReturnValue(of(details([tier(7)])));
      fixture.componentRef.setInput('campaignId', 99);
      settle();

      expect(component.saving()).toBe(false);

      create$.next({ id: 3 });
      create$.complete();
      settle();

      expect(toastMock.showSuccess).not.toHaveBeenCalled();
      expect(component.tiers().map((t) => t.id)).toEqual([7]);
    });
  });

  describe('five-tier limit is re-checked on submit', () => {
    it('blocks the create request when a refresh shows 5 tiers while the form is open', async () => {
      await setup(of(details([tier(1), tier(2), tier(3), tier(4)])));

      component.openCreate();
      settle();

      // Another tab added a fifth tier; a refresh now reports 5.
      campaignServiceMock.getDetails.mockReturnValue(
        of(details([tier(1), tier(2), tier(3), tier(4), tier(5)]))
      );
      component.retryRefresh();
      settle();

      expect(component.editor()?.kind).toBe('create');
      expect(component.createBlocked()).toBe(true);
      expect(q('[data-testid="create-blocked"]')).not.toBeNull();
      expect(
        q<HTMLButtonElement>('[data-testid="save-tier"]')?.disabled
      ).toBe(true);

      fillForm({ title: 'Sixth', minAmount: '10' });
      component.onSubmit();

      expect(tierServiceMock.create).not.toHaveBeenCalled();
      expect(component.formError()).toContain('at most 5 reward tiers');
      expect(component.saving()).toBe(false);
    });

    it('does not apply the cap check to edits of an existing tier', async () => {
      await setup(
        of(details([tier(1), tier(2), tier(3), tier(4), tier(5)]))
      );
      tierServiceMock.update.mockReturnValue(of({ id: 1 }));

      component.openEdit(component.tiers()[0]);
      settle();
      fillForm({ title: 'Renamed' });
      component.onSubmit();

      expect(tierServiceMock.update).toHaveBeenCalledTimes(1);
    });
  });

  describe('editor reset when the edited tier disappears', () => {
    it('closes the editor after a refresh no longer contains the tier', async () => {
      await setup(of(details([tier(1), tier(2)])));

      component.openEdit(component.tiers()[1]);
      settle();
      fillForm({ title: 'Half edited' });

      campaignServiceMock.getDetails.mockReturnValue(of(details([tier(1)])));
      component.retryRefresh();
      settle();

      expect(component.editor()).toBeNull();
      expect(component.form.controls.title.value).toBe('');
      expect(q('form.rt-editor')).toBeNull();
      expect(toastMock.showError).toHaveBeenCalledWith(
        'The reward tier you were editing no longer exists.'
      );
    });

    it('keeps the editor when the tier is still there', async () => {
      await setup(of(details([tier(1), tier(2)])));

      component.openEdit(component.tiers()[1]);
      settle();

      campaignServiceMock.getDetails.mockReturnValue(
        of(details([tier(1), tier(2, { title: 'Changed elsewhere' })]))
      );
      component.retryRefresh();
      settle();

      expect(component.editor()).toEqual({ kind: 'edit', tierId: 2 });
      expect(toastMock.showError).not.toHaveBeenCalled();
    });

    it('closes the editor and shows the backend message when a save finds the tier gone', async () => {
      await setup(of(details([tier(1), tier(2)])));

      tierServiceMock.update.mockReturnValue(
        throwError(() => problem(404, 'Reward tier not found.'))
      );
      campaignServiceMock.getDetails.mockReturnValue(of(details([tier(1)])));

      component.openEdit(component.tiers()[1]);
      settle();
      fillForm({ title: 'Renamed' });
      component.onSubmit();
      settle();

      expect(component.editor()).toBeNull();
      expect(toastMock.showError).toHaveBeenCalledWith('Reward tier not found.');
      expect(component.tiers().map((t) => t.id)).toEqual([1]);
    });

    it('closes the delete dialog and reports the backend message when the tier is already gone', async () => {
      await setup(of(details([tier(1), tier(2)])));

      tierServiceMock.delete.mockReturnValue(
        throwError(() => problem(404, 'Reward tier not found.'))
      );
      campaignServiceMock.getDetails.mockReturnValue(of(details([tier(2)])));

      component.requestDelete(component.tiers()[0]);
      component.confirmDelete();
      settle();

      expect(component.deleteTarget()).toBeNull();
      expect(toastMock.showError).toHaveBeenCalledWith('Reward tier not found.');
    });
  });

  describe('changes are disabled while the list is out of date', () => {
    async function setupStale(): Promise<void> {
      await setup(of(details([tier(1), tier(2)])));

      campaignServiceMock.getDetails.mockReturnValue(
        throwError(() => problem(500, 'Could not refresh.'))
      );
      component.retryRefresh();
      settle();
    }

    it('disables add, edit and delete after a failed refresh but keeps the list readable', async () => {
      await setupStale();

      expect(component.stale()).toBe(true);
      expect(qa('.rt-item').length).toBe(2);
      expect(q('[data-testid="stale-note"]')).not.toBeNull();
      expect(
        q<HTMLButtonElement>('[data-testid="add-tier"]')?.disabled
      ).toBe(true);
      expect(
        qa<HTMLButtonElement>('[data-testid="edit-tier"]').every((b) => b.disabled)
      ).toBe(true);
      expect(
        qa<HTMLButtonElement>('[data-testid="delete-tier"]').every((b) => b.disabled)
      ).toBe(true);

      component.openCreate();
      component.openEdit(component.tiers()[0]);
      component.requestDelete(component.tiers()[0]);

      expect(component.editor()).toBeNull();
      expect(component.deleteTarget()).toBeNull();
    });

    it('re-enables everything once a retry succeeds', async () => {
      await setupStale();

      campaignServiceMock.getDetails.mockReturnValue(
        of(details([tier(1), tier(2), tier(3)]))
      );
      component.retryRefresh();
      settle();

      expect(component.stale()).toBe(false);
      expect(q('[data-testid="stale-note"]')).toBeNull();
      expect(
        q<HTMLButtonElement>('[data-testid="add-tier"]')?.disabled
      ).toBe(false);
      expect(
        qa<HTMLButtonElement>('[data-testid="edit-tier"]').every((b) => !b.disabled)
      ).toBe(true);
    });

    it('blocks saving from an open editor and never calls the API', async () => {
      await setup(of(details([tier(1)])));

      component.openCreate();
      settle();
      fillForm({ title: 'New', minAmount: '10' });

      campaignServiceMock.getDetails.mockReturnValue(
        throwError(() => problem(500, 'Could not refresh.'))
      );
      component.retryRefresh();
      settle();

      expect(
        q<HTMLButtonElement>('[data-testid="save-tier"]')?.disabled
      ).toBe(true);

      component.onSubmit();

      expect(tierServiceMock.create).not.toHaveBeenCalled();
      expect(component.formError()).toContain('out of date');
      // Typed values survive so nothing is lost while the owner retries.
      expect(component.form.controls.title.value).toBe('New');
    });

    it('blocks a pending delete confirmation while stale', async () => {
      await setup(of(details([tier(1)])));

      component.requestDelete(component.tiers()[0]);

      campaignServiceMock.getDetails.mockReturnValue(
        throwError(() => problem(500, 'Could not refresh.'))
      );
      component.retryRefresh();
      settle();

      component.confirmDelete();

      expect(tierServiceMock.delete).not.toHaveBeenCalled();
      expect(component.deleteError()).toContain('out of date');
    });

    it('goes stale when the refresh after a successful save fails', async () => {
      await setup(of(details([tier(1)])));
      tierServiceMock.create.mockReturnValue(of({ id: 9 }));
      campaignServiceMock.getDetails.mockReturnValue(
        throwError(() => problem(500, 'Could not refresh.'))
      );

      component.openCreate();
      settle();
      submitValid();

      expect(component.stale()).toBe(true);
      expect(
        q<HTMLButtonElement>('[data-testid="add-tier"]')?.disabled
      ).toBe(true);
    });

    it('clears the stale lock when the campaignId changes', async () => {
      await setupStale();

      campaignServiceMock.getDetails.mockReturnValue(of(details([tier(7)])));
      fixture.componentRef.setInput('campaignId', 99);
      settle();

      expect(component.stale()).toBe(false);
      expect(component.tiers().map((t) => t.id)).toEqual([7]);
    });
  });

  describe('claimed tiers UX', () => {
    it('shows a progress bar and a hint for a claimed, limited tier', async () => {
      await setup(
        of(details([tier(1, { claimedCount: 4, limit: 10, placesLeft: 6 })]))
      );

      const bar = q('[data-testid="tier-progress"]');

      expect(bar?.getAttribute('aria-valuenow')).toBe('40');
      expect(bar?.getAttribute('aria-label')).toBe('Claimed 4 of 10');
      expect(q('[data-testid="tier-claimed-note"]')?.textContent).toContain(
        'deleting it may be refused'
      );
    });

    it('shows the hint but no progress bar for a claimed unlimited tier', async () => {
      await setup(of(details([tier(1, { claimedCount: 3, limit: null })])));

      expect(q('[data-testid="tier-progress"]')).toBeNull();
      expect(q('[data-testid="tier-claimed-note"]')).not.toBeNull();
    });

    it('shows neither for an unclaimed tier', async () => {
      await setup(of(details([tier(1, { claimedCount: 0, limit: 10, placesLeft: 10 })])));

      expect(q('[data-testid="tier-progress"]')).toBeNull();
      expect(q('[data-testid="tier-claimed-note"]')).toBeNull();
    });

    it('caps the progress at 100% when claims exceed the limit', async () => {
      await setup(of(details([tier(1, { claimedCount: 12, limit: 10, placesLeft: 0 })])));

      expect(
        q('[data-testid="tier-progress"]')?.getAttribute('aria-valuenow')
      ).toBe('100');
    });

    it('explains in the delete dialog that a claimed tier may be refused', async () => {
      await setup(of(details([tier(1, { claimedCount: 2 }), tier(2)])));

      component.requestDelete(component.tiers()[0]);
      expect(component.deleteMessage()).toContain('2 claimed');
      expect(component.deleteMessage()).toContain('may refuse');

      component.cancelDelete();
      component.requestDelete(component.tiers()[1]);
      expect(component.deleteMessage()).not.toContain('claimed');
    });

    it('notes the claims in the editor and warns when the new limit is lower', async () => {
      await setup(
        of(details([tier(1, { claimedCount: 5, limit: 10, placesLeft: 5 })]))
      );

      component.openEdit(component.tiers()[0]);
      settle();

      expect(q('[data-testid="claimed-edit-note"]')?.textContent).toContain(
        '5 already claimed'
      );
      expect(q('[data-testid="limit-below-claimed"]')).toBeNull();

      component.form.controls.limit.setValue('3');
      settle();

      expect(q('[data-testid="limit-below-claimed"]')?.textContent).toContain(
        'lower than the 5 already claimed'
      );
      // A hint only: the form is still valid and the backend decides.
      expect(component.form.controls.limit.valid).toBe(true);

      component.form.controls.limit.setValue('5');
      settle();
      expect(q('[data-testid="limit-below-claimed"]')).toBeNull();
    });

    it('shows no claimed notice in the editor for an unclaimed tier', async () => {
      await setup(of(details([tier(1, { claimedCount: 0 })])));

      component.openEdit(component.tiers()[0]);
      settle();

      expect(q('[data-testid="claimed-edit-note"]')).toBeNull();
    });
  });

  describe('exact monetary amounts from the API', () => {
    it('displays and edits the exact amount instead of a rounded JS number', async () => {
      await setup(
        of(
          details([
            tier(1, {
              minAmount: 1234567890123456.8,
              minAmountExact: '1234567890123456.78',
            }),
          ])
        )
      );

      expect(q('[data-testid="tier-min-amount"]')?.textContent?.trim()).toBe(
        '$1,234,567,890,123,456.78'
      );

      component.openEdit(component.tiers()[0]);
      expect(component.form.controls.minAmount.value).toBe('1234567890123456.78');

      tierServiceMock.update.mockReturnValue(of({ id: 1 }));
      component.onSubmit();

      expect(tierServiceMock.update).toHaveBeenCalledWith(
        CAMPAIGN_ID,
        1,
        expect.objectContaining({ minAmount: '1234567890123456.78' })
      );
    });

    it('falls back to the numeric amount when no exact text is present', async () => {
      await setup(of(details([tier(1, { minAmount: 99.5 })])));

      expect(q('[data-testid="tier-min-amount"]')?.textContent?.trim()).toBe(
        '$99.50'
      );

      component.openEdit(component.tiers()[0]);
      expect(component.form.controls.minAmount.value).toBe('99.5');
    });
  });
});
