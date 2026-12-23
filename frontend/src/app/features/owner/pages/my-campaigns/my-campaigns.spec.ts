import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Observable, Subject, of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type {
  CampaignDetailsResponse,
  CampaignResponse,
} from '../../../../core/models/campaign.models';
import type { CampaignStatus } from '../../../../core/models/campaign-status';
import type { PagedResult } from '../../../../core/models/paged-result';
import { ToastService } from '../../../../core/toast/toast.service';
import { CampaignService } from '../../../campaigns/services/campaign.service';
import { OwnerCampaignService } from '../../services/owner-campaign.service';
import { MY_CAMPAIGNS_PAGE_SIZE, MyCampaignsPage } from './my-campaigns';

const ALL_STATUSES: CampaignStatus[] = [
  'Draft',
  'PendingReview',
  'Rejected',
  'Live',
  'Successful',
  'Failed',
  'Cancelled',
];

/** Exactly the actions the requirements allow per status. */
const EXPECTED_ACTIONS: Record<CampaignStatus, string[]> = {
  Draft: ['edit', 'tiers', 'submit'],
  PendingReview: ['view'],
  Rejected: ['edit', 'resubmit'],
  Live: ['view', 'update'],
  Successful: ['view', 'update', 'report'],
  Failed: ['view', 'update', 'report'],
  Cancelled: [],
};

function campaign(
  id: number,
  status: CampaignStatus,
  overrides: Partial<CampaignResponse> = {}
): CampaignResponse {
  return {
    id,
    title: `Campaign ${id}`,
    summary: `Summary ${id}`,
    story: 'Story',
    categoryId: 1,
    goal: 1500,
    durationDays: 30,
    coverImageUrl: null,
    status,
    createdAt: '2026-11-01T10:00:00Z',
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

function paged(
  items: CampaignResponse[],
  totalPages = 1,
  page = 1
): PagedResult<CampaignResponse> {
  return {
    items,
    totalCount: items.length,
    page,
    pageSize: MY_CAMPAIGNS_PAGE_SIZE,
    totalPages,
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

describe('MyCampaignsPage', () => {
  let fixture: ComponentFixture<MyCampaignsPage>;
  let component: MyCampaignsPage;

  const ownerMock = {
    getMine: vi.fn(),
    submit: vi.fn(),
    resubmit: vi.fn(),
  };
  const campaignMock = { getDetails: vi.fn() };
  const toastMock = { showSuccess: vi.fn(), showError: vi.fn(), showInfo: vi.fn() };

  /** Reward tiers the details API reports per campaign id (default: 1). */
  let tierCounts: Record<number, number>;
  /** Live status the details API reports per campaign id (default: list status). */
  let liveStatus: Record<number, CampaignStatus>;
  let listStatus: Record<number, CampaignStatus>;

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
  const row = (id: number): HTMLElement | null =>
    q(`tr[data-campaign-id="${id}"]`);
  const actions = (id: number): string[] =>
    Array.from(row(id)?.querySelectorAll('[data-action]') ?? []).map(
      (el) => el.getAttribute('data-action') ?? ''
    );
  const button = (id: number, action: string): HTMLButtonElement | null =>
    row(id)?.querySelector<HTMLButtonElement>(`[data-action="${action}"]`) ?? null;
  const dialog = (): HTMLDialogElement | null => q('app-confirm-dialog dialog');

  function settle(): void {
    fixture.detectChanges();
    fixture.detectChanges();
  }

  async function setup(
    list: Observable<PagedResult<CampaignResponse>> = of(paged([]))
  ): Promise<void> {
    ownerMock.getMine.mockReset();
    ownerMock.submit.mockReset();
    ownerMock.resubmit.mockReset();
    campaignMock.getDetails.mockReset();
    toastMock.showSuccess.mockReset();
    toastMock.showError.mockReset();

    tierCounts = {};
    liveStatus = {};
    listStatus = {};

    ownerMock.getMine.mockImplementation(() => list);
    campaignMock.getDetails.mockImplementation((id: number) =>
      of({
        id,
        status: liveStatus[id] ?? listStatus[id] ?? 'Draft',
        rewardTiers: Array.from({ length: tierCounts[id] ?? 1 }, (_, i) => ({
          id: i + 1,
        })),
      } as unknown as CampaignDetailsResponse)
    );

    await TestBed.configureTestingModule({
      imports: [MyCampaignsPage],
      providers: [
        provideRouter([]),
        { provide: OwnerCampaignService, useValue: ownerMock },
        { provide: CampaignService, useValue: campaignMock },
        { provide: ToastService, useValue: toastMock },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(MyCampaignsPage);
    component = fixture.componentInstance;
    settle();
  }

  /** Load the page with the given campaigns. */
  async function setupWith(
    list: CampaignResponse[],
    totalPages = 1
  ): Promise<void> {
    await setup(of(paged(list, totalPages)));
  }

  /** Same, but first register the tier counts the details API will report. */
  async function setupWithTiers(
    list: CampaignResponse[],
    counts: Record<number, number> = {}
  ): Promise<void> {
    ownerMock.getMine.mockReset();
    await setup(of(paged([])));
    // Rebuild with data: reuse the mocks but reload the page.
    tierCounts = counts;
    listStatus = Object.fromEntries(list.map((c) => [c.id, c.status]));
    ownerMock.getMine.mockImplementation(() => of(paged(list)));
    component.load('initial');
    settle();
  }

  describe('table states', () => {
    it('shows a loading state until the list arrives', async () => {
      const pending$ = new Subject<PagedResult<CampaignResponse>>();
      await setup(pending$.asObservable());

      expect(component.table()).toBe('loading');
      expect(root().textContent).toContain('Loading your campaigns');
      expect(q('table')).toBeNull();

      pending$.next(paged([campaign(1, 'Live')]));
      settle();

      expect(component.table()).toBe('ready');
      expect(qa('tbody tr').length).toBe(1);
    });

    it('requests the first page of my campaigns', async () => {
      await setupWith([campaign(1, 'Live')]);

      expect(ownerMock.getMine).toHaveBeenCalledWith(1, MY_CAMPAIGNS_PAGE_SIZE);
    });

    it('shows an empty state with a link to create a campaign', async () => {
      await setupWith([]);

      expect(component.table()).toBe('empty');
      expect(root().textContent).toContain('No campaigns yet');
      expect(q('table')).toBeNull();
      expect(
        q<HTMLAnchorElement>('[data-testid="empty-create"]')?.getAttribute('href')
      ).toBe('/owner/campaigns/new');
    });

    it('shows the API error with a retry when loading fails', async () => {
      await setup(throwError(() => problem(500, 'The server is on fire.')));

      expect(component.table()).toBe('error');
      expect(component.error()).toBe('The server is on fire.');
      expect(root().textContent).toContain('The server is on fire.');
      expect(q('table')).toBeNull();

      ownerMock.getMine.mockImplementation(() => of(paged([campaign(1, 'Live')])));
      q<HTMLButtonElement>('app-state-message button')?.click();
      settle();

      expect(component.table()).toBe('ready');
      expect(component.error()).toBeNull();
    });

    it('shows a friendly message for a network failure', async () => {
      await setup(
        throwError(
          () => new HttpErrorResponse({ status: 0, statusText: 'Unknown Error' })
        )
      );

      expect(component.table()).toBe('error');
      expect(component.error()).toContain('Unable to connect to the server');
    });

    it('keeps the list and shows a warning when a refresh fails', async () => {
      await setupWith([campaign(1, 'Live')]);

      ownerMock.getMine.mockImplementation(() =>
        throwError(() => problem(503, 'Service unavailable.'))
      );
      component.load('refresh');
      settle();

      expect(component.table()).toBe('ready');
      expect(qa('tbody tr').length).toBe(1);
      expect(q('[data-testid="feedback-message"]')?.textContent).toContain(
        'Service unavailable.'
      );
      expect(component.refreshing()).toBe(false);
    });

    it('pages through the list and steps back when a page disappears', async () => {
      await setupWith([campaign(1, 'Live')], 3);

      expect(q('app-pagination')).not.toBeNull();

      component.goToPage(2);
      settle();
      expect(ownerMock.getMine).toHaveBeenLastCalledWith(2, MY_CAMPAIGNS_PAGE_SIZE);

      // Page 2 is gone after a refresh: go back to page 1.
      ownerMock.getMine.mockImplementation((page: number) =>
        of(paged(page === 1 ? [campaign(1, 'Live')] : [], 1, page))
      );
      component.load('refresh');
      settle();

      expect(component.page()).toBe(1);
      expect(component.table()).toBe('ready');
    });

    it('hides the pagination when there is a single page', async () => {
      await setupWith([campaign(1, 'Live')], 1);

      expect(q('app-pagination')).toBeNull();
    });
  });

  describe('status badges and actions', () => {
    it.each(ALL_STATUSES)('shows exactly the allowed actions for %s', async (status) => {
      await setupWithTiers([campaign(1, status)]);

      expect(actions(1)).toEqual(EXPECTED_ACTIONS[status]);
    });

    it.each(ALL_STATUSES)('renders the %s status badge', async (status) => {
      await setupWithTiers([campaign(1, status)]);

      const badge = row(1)?.querySelector('app-status-badge');

      expect(badge).not.toBeNull();
      expect(badge?.textContent?.trim()).toBe(
        status === 'PendingReview' ? 'Pending Review' : status
      );
    });

    it('renders all statuses side by side with their own actions', async () => {
      await setupWithTiers(ALL_STATUSES.map((s, i) => campaign(i + 1, s)));

      ALL_STATUSES.forEach((status, i) => {
        expect(actions(i + 1), status).toEqual(EXPECTED_ACTIONS[status]);
      });
    });

    it('never offers Submit or Resubmit outside Draft and Rejected', async () => {
      await setupWithTiers(ALL_STATUSES.map((s, i) => campaign(i + 1, s)));

      for (const status of ALL_STATUSES) {
        const id = ALL_STATUSES.indexOf(status) + 1;

        if (status !== 'Draft') {
          expect(button(id, 'submit'), `${status} submit`).toBeNull();
        }

        if (status !== 'Rejected') {
          expect(button(id, 'resubmit'), `${status} resubmit`).toBeNull();
        }
      }
    });

    it('points the actions at the right pages', async () => {
      await setupWithTiers([
        campaign(1, 'Draft'),
        campaign(2, 'Live'),
        campaign(3, 'Successful'),
      ]);

      const href = (id: number, action: string): string | null | undefined =>
        row(id)?.querySelector(`[data-action="${action}"]`)?.getAttribute('href');

      expect(href(1, 'edit')).toBe('/owner/campaigns/1/edit');
      expect(href(1, 'tiers')).toBe('/owner/campaigns/1/edit#reward-tiers-slot');
      expect(href(2, 'view')).toBe('/campaigns/2');
      expect(href(2, 'update')).toBe('/campaigns/2#updates-heading');
      expect(href(3, 'report')).toBe('/reports?campaignId=3');
    });

    it('uses small action buttons', async () => {
      await setupWithTiers([campaign(1, 'Draft'), campaign(2, 'Live')]);

      const all = qa('[data-action]');

      expect(all.length).toBeGreaterThan(0);
      expect(all.every((el) => el.classList.contains('btn-sm'))).toBe(true);
    });
  });

  describe('decision reasons', () => {
    it('shows the rejection reason for a Rejected campaign', async () => {
      await setupWithTiers([
        campaign(1, 'Rejected', { decisionReason: 'The story needs more detail.' }),
      ]);

      const reason = row(1)?.querySelector('[data-testid="decision-reason"]');

      expect(reason?.textContent).toContain('Rejection reason');
      expect(reason?.textContent).toContain('The story needs more detail.');
    });

    it('shows the cancellation reason for a Cancelled campaign', async () => {
      await setupWithTiers([
        campaign(1, 'Cancelled', { decisionReason: 'Violated the platform rules.' }),
      ]);

      const reason = row(1)?.querySelector('[data-testid="decision-reason"]');

      expect(reason?.textContent).toContain('Cancellation reason');
      expect(reason?.textContent).toContain('Violated the platform rules.');
      expect(row(1)?.querySelector('[data-testid="no-actions"]')).not.toBeNull();
    });

    it('says so when no reason was provided', async () => {
      await setupWithTiers([
        campaign(1, 'Rejected'),
        campaign(2, 'Cancelled'),
      ]);

      expect(row(1)?.textContent).toContain('No reason was provided.');
      expect(row(2)?.textContent).toContain('No reason was provided.');
    });

    it('shows no reason block for other statuses', async () => {
      await setupWithTiers(
        ALL_STATUSES.filter((s) => s !== 'Rejected' && s !== 'Cancelled').map(
          (s, i) => campaign(i + 1, s, { decisionReason: 'stale text' })
        )
      );

      expect(q('[data-testid="decision-reason"]')).toBeNull();
      expect(root().textContent).not.toContain('stale text');
    });
  });

  describe('reward tiers gate the submit button', () => {
    it('disables Submit while the tiers are being checked', async () => {
      const details$ = new Subject<CampaignDetailsResponse>();
      await setup(of(paged([campaign(1, 'Draft')])));
      campaignMock.getDetails.mockReturnValue(details$.asObservable());
      component.load('refresh');
      settle();

      expect(component.tierInfo(component.items()[0])).toBe('loading');
      expect(button(1, 'submit')?.disabled).toBe(true);
      expect(q('[data-testid="tier-hint"]')?.textContent).toContain('Checking');

      details$.next({ id: 1, status: 'Draft', rewardTiers: [{ id: 1 }] } as never);
      settle();

      expect(button(1, 'submit')?.disabled).toBe(false);
    });

    it('enables Submit when the campaign has a reward tier', async () => {
      await setupWithTiers([campaign(1, 'Draft')], { 1: 2 });

      expect(button(1, 'submit')?.disabled).toBe(false);
      expect(q('[data-testid="tier-hint"]')).toBeNull();
    });

    it('disables Submit and explains why when there are no tiers', async () => {
      await setupWithTiers([campaign(1, 'Draft')], { 1: 0 });

      expect(button(1, 'submit')?.disabled).toBe(true);
      expect(q('[data-testid="tier-hint"]')?.textContent).toContain(
        'Add at least one reward tier before submitting'
      );

      component.askConfirmation(component.items()[0]);
      expect(component.confirm()).toBeNull();
    });

    it('disables Resubmit when a Rejected campaign has no tiers', async () => {
      await setupWithTiers([campaign(1, 'Rejected')], { 1: 0 });

      expect(button(1, 'resubmit')?.disabled).toBe(true);
      expect(q('[data-testid="tier-hint"]')?.textContent).toContain('resubmitting');
    });

    it('disables Submit when the tiers are unknown and lets the owner check again', async () => {
      await setup(of(paged([campaign(1, 'Draft')])));
      campaignMock.getDetails.mockReturnValue(
        throwError(() => problem(500, 'boom'))
      );
      component.load('refresh');
      settle();

      expect(component.tierInfo(component.items()[0])).toBe('error');
      expect(button(1, 'submit')?.disabled).toBe(true);
      expect(q('[data-testid="tier-hint"]')?.textContent).toContain(
        'Could not check the reward tiers'
      );

      campaignMock.getDetails.mockReturnValue(
        of({ id: 1, status: 'Draft', rewardTiers: [{ id: 1 }] } as never)
      );
      q<HTMLButtonElement>('[data-testid="recheck-tiers"]')?.click();
      settle();

      expect(button(1, 'submit')?.disabled).toBe(false);
    });

    it('asks the details API without a global error toast, only for Draft and Rejected', async () => {
      await setupWithTiers([
        campaign(1, 'Draft'),
        campaign(2, 'Rejected'),
        campaign(3, 'Live'),
        campaign(4, 'PendingReview'),
      ]);

      const ids = campaignMock.getDetails.mock.calls.map((c) => c[0]);

      expect(ids.sort()).toEqual([1, 2]);
      expect(campaignMock.getDetails).toHaveBeenCalledWith(1, { skipErrorToast: true });
    });

    it('fixes a stale row when the details show a different status', async () => {
      await setupWithTiers([campaign(1, 'Draft')]);

      liveStatus[1] = 'PendingReview';
      component.load('refresh');
      // The list still says Draft, the details say PendingReview.
      settle();

      expect(component.items()[0].status).toBe('PendingReview');
      expect(actions(1)).toEqual(['view']);
    });
  });

  describe('confirmation', () => {
    it('asks before submitting and does not call the API yet', async () => {
      await setupWithTiers([campaign(1, 'Draft')]);

      button(1, 'submit')?.click();
      settle();

      expect(component.confirm()).toEqual({ id: 1, action: 'submit' });
      expect(dialog()?.hasAttribute('open')).toBe(true);
      expect(q('app-confirm-dialog')?.textContent).toContain('Submit campaign for review');
      expect(q('app-confirm-dialog')?.textContent).toContain('Campaign 1');
      expect(ownerMock.submit).not.toHaveBeenCalled();
    });

    it('asks before resubmitting', async () => {
      await setupWithTiers([campaign(1, 'Rejected')]);

      button(1, 'resubmit')?.click();
      settle();

      expect(component.confirm()).toEqual({ id: 1, action: 'resubmit' });
      expect(q('app-confirm-dialog')?.textContent).toContain(
        'Resubmit campaign for review'
      );
      expect(ownerMock.resubmit).not.toHaveBeenCalled();
    });

    it('does nothing when the owner cancels', async () => {
      await setupWithTiers([campaign(1, 'Draft')]);

      button(1, 'submit')?.click();
      settle();
      component.cancelConfirmation();
      settle();

      expect(component.confirm()).toBeNull();
      expect(dialog()?.hasAttribute('open')).toBe(false);
      expect(ownerMock.submit).not.toHaveBeenCalled();
      expect(actions(1)).toContain('submit');
    });

    it('submits through the confirm button of the dialog', async () => {
      await setupWithTiers([campaign(1, 'Draft')]);
      ownerMock.submit.mockReturnValue(of(campaign(1, 'PendingReview')));

      button(1, 'submit')?.click();
      settle();

      const confirmButton = qa<HTMLButtonElement>('app-confirm-dialog button').find(
        (b) => b.textContent?.trim() === 'Submit'
      );
      confirmButton?.click();
      settle();

      expect(ownerMock.submit).toHaveBeenCalledWith(1);
    });
  });

  describe('submit and resubmit', () => {
    it('submits a Draft and shows PendingReview at once, without reloading', async () => {
      await setupWithTiers([campaign(1, 'Draft')]);
      ownerMock.getMine.mockClear();
      ownerMock.submit.mockReturnValue(
        of(campaign(1, 'PendingReview', { submittedAt: '2026-12-18T09:00:00Z' }))
      );

      component.askConfirmation(component.items()[0]);
      component.confirmAction();
      settle();

      expect(ownerMock.submit).toHaveBeenCalledWith(1);
      expect(ownerMock.resubmit).not.toHaveBeenCalled();
      expect(component.items()[0].status).toBe('PendingReview');
      expect(row(1)?.querySelector('app-status-badge')?.textContent?.trim()).toBe(
        'Pending Review'
      );
      expect(actions(1)).toEqual(['view']);
      expect(component.busyId()).toBeNull();
      expect(component.confirm()).toBeNull();
      expect(dialog()?.hasAttribute('open')).toBe(false);
      expect(ownerMock.getMine).not.toHaveBeenCalled();
      expect(toastMock.showSuccess).toHaveBeenCalledWith(
        expect.stringContaining('submitted')
      );
      expect(q('[data-testid="feedback"]')).toBeNull();
    });

    it('resubmits a Rejected campaign, clears the old reason and shows PendingReview', async () => {
      await setupWithTiers([
        campaign(1, 'Rejected', { decisionReason: 'Add more photos.' }),
      ]);
      ownerMock.resubmit.mockReturnValue(of(campaign(1, 'PendingReview')));

      component.askConfirmation(component.items()[0]);
      component.confirmAction();
      settle();

      expect(ownerMock.resubmit).toHaveBeenCalledWith(1);
      expect(ownerMock.submit).not.toHaveBeenCalled();
      expect(component.items()[0].status).toBe('PendingReview');
      expect(q('[data-testid="decision-reason"]')).toBeNull();
      expect(actions(1)).toEqual(['view']);
      expect(toastMock.showSuccess).toHaveBeenCalledWith(
        expect.stringContaining('resubmitted')
      );
    });

    it('lets a Rejected campaign be edited before it is resubmitted', async () => {
      await setupWithTiers([campaign(1, 'Rejected')]);

      expect(actions(1)).toContain('edit');
      expect(
        row(1)?.querySelector('[data-action="edit"]')?.getAttribute('href')
      ).toBe('/owner/campaigns/1/edit');
      expect(actions(1)).toContain('resubmit');
    });

    it('only touches the submitted campaign', async () => {
      await setupWithTiers([campaign(1, 'Draft'), campaign(2, 'Draft')]);
      ownerMock.submit.mockReturnValue(of(campaign(2, 'PendingReview')));

      component.askConfirmation(component.items()[1]);
      component.confirmAction();
      settle();

      expect(component.items()[0].status).toBe('Draft');
      expect(component.items()[1].status).toBe('PendingReview');
    });
  });

  describe('pending requests are locked', () => {
    async function startSubmit(): Promise<Subject<CampaignResponse>> {
      await setupWithTiers([campaign(1, 'Draft'), campaign(2, 'Draft'), campaign(3, 'Live')]);

      const submit$ = new Subject<CampaignResponse>();
      ownerMock.submit.mockReturnValue(submit$.asObservable());

      component.askConfirmation(component.items()[0]);
      component.confirmAction();
      settle();

      return submit$;
    }

    it('marks the campaign busy and locks its actions', async () => {
      await startSubmit();

      expect(component.busyId()).toBe(1);
      expect(row(1)?.getAttribute('aria-busy')).toBe('true');
      expect(button(1, 'submit')?.disabled).toBe(true);
      expect(button(1, 'submit')?.textContent).toContain('Submitting');

      for (const link of ['edit', 'tiers']) {
        const el = row(1)?.querySelector(`[data-action="${link}"]`);

        expect(el?.classList.contains('disabled'), link).toBe(true);
        expect(el?.getAttribute('aria-disabled'), link).toBe('true');
        expect(el?.getAttribute('tabindex'), link).toBe('-1');
      }
    });

    it('disables the other submit buttons but keeps navigation available', async () => {
      await startSubmit();

      expect(button(2, 'submit')?.disabled).toBe(true);
      expect(
        row(2)?.querySelector('[data-action="edit"]')?.classList.contains('disabled')
      ).toBe(false);
      expect(
        row(3)?.querySelector('[data-action="view"]')?.classList.contains('disabled')
      ).toBe(false);
    });

    it('shows the dialog as busy and ignores a second confirmation', async () => {
      await startSubmit();

      const confirmButton = qa<HTMLButtonElement>('app-confirm-dialog button').find(
        (b) => b.textContent?.includes('Processing')
      );

      expect(confirmButton?.disabled).toBe(true);

      component.confirmAction();
      component.confirmAction();

      expect(ownerMock.submit).toHaveBeenCalledTimes(1);
    });

    it('cannot start another request or close the dialog while one runs', async () => {
      await startSubmit();

      component.askConfirmation(component.items()[1]);
      component.cancelConfirmation();

      expect(component.confirm()).toEqual({ id: 1, action: 'submit' });
      expect(ownerMock.submit).toHaveBeenCalledTimes(1);
    });

    it('locks refresh and pagination while the request runs', async () => {
      await startSubmit();

      expect(q<HTMLButtonElement>('[data-testid="refresh"]')?.disabled).toBe(true);

      const page = component.page();
      component.goToPage(page + 1);
      expect(component.page()).toBe(page);
    });

    it('unlocks everything when the request finishes', async () => {
      const submit$ = await startSubmit();

      submit$.next(campaign(1, 'PendingReview'));
      submit$.complete();
      settle();

      expect(component.busyId()).toBeNull();
      expect(row(1)?.getAttribute('aria-busy')).toBeNull();
      expect(button(2, 'submit')?.disabled).toBe(false);
      expect(q<HTMLButtonElement>('[data-testid="refresh"]')?.disabled).toBe(false);
    });

    it('unlocks the campaign again when the request fails', async () => {
      const submit$ = await startSubmit();

      submit$.error(problem(500, 'Server error.'));
      settle();

      expect(component.busyId()).toBeNull();
      expect(row(1)?.getAttribute('aria-busy')).toBeNull();
      expect(component.items()[0].status).toBe('Draft');
    });
  });

  describe('API errors', () => {
    it('shows the actual API message when there are no reward tiers', async () => {
      await setupWithTiers([campaign(1, 'Draft')]);

      ownerMock.submit.mockReturnValue(
        throwError(() =>
          problem(400, 'At least one reward tier is required before submitting a campaign.')
        )
      );
      // The owner's tiers were deleted elsewhere: the refresh finds none.
      tierCounts[1] = 0;

      component.askConfirmation(component.items()[0]);
      component.confirmAction();
      settle();

      expect(q('[data-testid="feedback-message"]')?.textContent).toContain(
        'At least one reward tier is required before submitting a campaign.'
      );
      expect(q('[data-testid="feedback"]')?.classList.contains('alert-danger')).toBe(true);
      expect(component.items()[0].status).toBe('Draft');
      expect(component.busyId()).toBeNull();
      expect(component.confirm()).toBeNull();
      expect(toastMock.showSuccess).not.toHaveBeenCalled();
      // The refresh also learned there are no tiers, so Submit is disabled now.
      expect(button(1, 'submit')?.disabled).toBe(true);
    });

    it('shows the API message for a resubmit without tiers', async () => {
      await setupWithTiers([campaign(1, 'Rejected')]);

      ownerMock.resubmit.mockReturnValue(
        throwError(() =>
          problem(400, 'At least one reward tier is required before resubmitting a campaign.')
        )
      );

      component.askConfirmation(component.items()[0]);
      component.confirmAction();
      settle();

      expect(q('[data-testid="feedback-message"]')?.textContent).toContain(
        'before resubmitting a campaign.'
      );
    });

    it('handles a 409 conflict: shows the message and refreshes the stale status', async () => {
      await setupWithTiers([campaign(1, 'Draft')]);

      ownerMock.submit.mockReturnValue(
        throwError(() =>
          problem(409, 'A campaign in status PendingReview cannot be submitted.')
        )
      );
      // Someone (another tab) already submitted it: the list now says so.
      ownerMock.getMine.mockImplementation(() =>
        of(paged([campaign(1, 'PendingReview')]))
      );

      component.askConfirmation(component.items()[0]);
      component.confirmAction();
      settle();

      const note = q('[data-testid="feedback"]');

      expect(note?.classList.contains('alert-warning')).toBe(true);
      expect(note?.textContent).toContain(
        'A campaign in status PendingReview cannot be submitted.'
      );
      expect(note?.textContent).toContain('The list was refreshed');
      expect(component.items()[0].status).toBe('PendingReview');
      expect(actions(1)).toEqual(['view']);
      expect(component.busyId()).toBeNull();
      expect(component.confirm()).toBeNull();
    });

    it('handles a 409 on resubmit the same way', async () => {
      await setupWithTiers([campaign(1, 'Rejected')]);

      ownerMock.resubmit.mockReturnValue(
        throwError(() => problem(409, 'Only Rejected campaigns can be resubmitted.'))
      );
      ownerMock.getMine.mockImplementation(() => of(paged([campaign(1, 'Live')])));

      component.askConfirmation(component.items()[0]);
      component.confirmAction();
      settle();

      expect(q('[data-testid="feedback-message"]')?.textContent).toContain(
        'Only Rejected campaigns can be resubmitted.'
      );
      expect(actions(1)).toEqual(['view', 'update']);
    });

    it('shows backend validation errors, including field messages', async () => {
      await setupWithTiers([campaign(1, 'Draft')]);

      ownerMock.submit.mockReturnValue(
        throwError(() =>
          problem(400, 'One or more validation errors occurred.', {
            Title: ['Campaign title is required.'],
            Goal: ['Goal must be greater than zero.'],
          })
        )
      );

      component.askConfirmation(component.items()[0]);
      component.confirmAction();
      settle();

      expect(q('[data-testid="feedback-message"]')?.textContent).toContain(
        'One or more validation errors occurred.'
      );

      const details = qa('[data-testid="feedback-details"] li').map((li) =>
        li.textContent?.trim()
      );

      expect(details).toEqual([
        'Campaign title is required.',
        'Goal must be greater than zero.',
      ]);
    });

    it('shows the API message when another owner’s campaign is refused (403)', async () => {
      await setupWithTiers([campaign(1, 'Draft')]);

      ownerMock.submit.mockReturnValue(
        throwError(() => problem(403, 'You are not allowed to submit this campaign.'))
      );

      component.askConfirmation(component.items()[0]);
      component.confirmAction();
      settle();

      expect(q('[data-testid="feedback-message"]')?.textContent).toContain(
        'You are not allowed to submit this campaign.'
      );
      expect(component.busyId()).toBeNull();
    });

    it('handles a campaign that no longer exists (404) and refreshes the list', async () => {
      await setupWithTiers([campaign(1, 'Draft'), campaign(2, 'Live')]);

      ownerMock.submit.mockReturnValue(
        throwError(() => problem(404, 'Campaign with id 1 was not found.'))
      );
      ownerMock.getMine.mockImplementation(() => of(paged([campaign(2, 'Live')])));

      component.askConfirmation(component.items()[0]);
      component.confirmAction();
      settle();

      expect(q('[data-testid="feedback-message"]')?.textContent).toContain(
        'Campaign with id 1 was not found.'
      );
      expect(row(1)).toBeNull();
      expect(row(2)).not.toBeNull();
    });

    it('handles a network failure during submit without refreshing', async () => {
      await setupWithTiers([campaign(1, 'Draft')]);
      ownerMock.getMine.mockClear();

      ownerMock.submit.mockReturnValue(
        throwError(() => new HttpErrorResponse({ status: 0 }))
      );

      component.askConfirmation(component.items()[0]);
      component.confirmAction();
      settle();

      expect(q('[data-testid="feedback-message"]')?.textContent).toContain(
        'Unable to connect to the server'
      );
      expect(ownerMock.getMine).not.toHaveBeenCalled();
      expect(component.items()[0].status).toBe('Draft');
    });

    it('handles a server error (500)', async () => {
      await setupWithTiers([campaign(1, 'Draft')]);
      ownerMock.getMine.mockClear();

      ownerMock.submit.mockReturnValue(
        throwError(() => problem(500, 'Something went wrong.'))
      );

      component.askConfirmation(component.items()[0]);
      component.confirmAction();
      settle();

      expect(q('[data-testid="feedback-message"]')?.textContent).toContain(
        'Something went wrong.'
      );
      expect(component.busyId()).toBeNull();
    });

    it('lets the owner dismiss the message and clears it on the next attempt', async () => {
      await setupWithTiers([campaign(1, 'Draft')]);

      ownerMock.submit.mockReturnValue(throwError(() => problem(500, 'Oops.')));
      component.askConfirmation(component.items()[0]);
      component.confirmAction();
      settle();
      expect(q('[data-testid="feedback"]')).not.toBeNull();

      q<HTMLButtonElement>('[data-testid="dismiss-feedback"]')?.click();
      settle();
      expect(q('[data-testid="feedback"]')).toBeNull();

      ownerMock.submit.mockReturnValue(throwError(() => problem(500, 'Again.')));
      component.askConfirmation(component.items()[0]);
      expect(component.feedback()).toBeNull();
    });
  });

  describe('stale status', () => {
    it('closes the confirmation and explains when a refresh shows the campaign moved on', async () => {
      await setupWithTiers([campaign(1, 'Draft')]);

      component.askConfirmation(component.items()[0]);
      settle();
      expect(component.confirm()).not.toBeNull();

      ownerMock.getMine.mockImplementation(() =>
        of(paged([campaign(1, 'PendingReview')]))
      );
      component.load('refresh');
      settle();

      expect(component.confirm()).toBeNull();
      expect(dialog()?.hasAttribute('open')).toBe(false);
      expect(q('[data-testid="feedback-message"]')?.textContent).toContain(
        'is now PendingReview'
      );
      expect(actions(1)).toEqual(['view']);
    });

    it('closes the confirmation when the campaign vanished from the list', async () => {
      await setupWithTiers([campaign(1, 'Draft')]);

      component.askConfirmation(component.items()[0]);
      ownerMock.getMine.mockImplementation(() => of(paged([campaign(2, 'Live')])));
      component.load('refresh');
      settle();

      expect(component.confirm()).toBeNull();
      expect(q('[data-testid="feedback-message"]')?.textContent).toContain(
        'no longer in your list'
      );
    });

    it('keeps the confirmation when a refresh shows the same status', async () => {
      await setupWithTiers([campaign(1, 'Draft')]);

      component.askConfirmation(component.items()[0]);
      component.load('refresh');
      settle();

      expect(component.confirm()).toEqual({ id: 1, action: 'submit' });
    });
  });

  describe('funding performance', () => {
    const cell = (root: HTMLElement, id: number) =>
      root.querySelector<HTMLElement>(`[data-campaign-id="${id}"] [data-testid="funding"]`)!;
    const text = (el: HTMLElement) => el.textContent!.replace(/\s+/g, ' ').trim();

    it.each([
      [3750, 75, '75%', '75%'],
      [6000, 120, '120%', '100%'],
    ])('shows %s raised of 5000 as %s percent', async (raised, percent, label, width) => {
      await setup(of(paged([{ ...campaign(1, 'Live'), goal: 5000, raisedAmount: raised, percentFunded: percent, backersCount: 8 }])));
      settle();
      const funding = cell(root(), 1);

      expect(text(funding)).toContain('raised of $5,000');
      expect(text(funding)).toContain(label);
      expect(text(funding)).toContain('8 backers');
      expect(funding.querySelector<HTMLElement>('.progress-bar')!.style.width).toBe(width);
    });

    it('hides the bar for a zero goal and names a missing category', async () => {
      await setup(of(paged([{ ...campaign(1, 'Live'), goal: 0, categoryName: null }])));
      settle();

      expect(cell(root(), 1).querySelector('app-progress-bar')).toBeNull();
      expect(text(cell(root(), 1))).toContain('No funding goal set');
      expect(text(root().querySelector<HTMLElement>('[data-testid="category"]')!)).toBe('Uncategorized');
    });

    it.each(['Draft', 'PendingReview', 'Rejected'] as const)('shows no performance for %s', async (status) => {
      await setup(of(paged([campaign(1, status)])));
      settle();

      expect(text(cell(root(), 1))).toContain('Not open for pledges');
      expect(text(cell(root(), 1))).not.toMatch(/raised|backer|%/);
      expect(cell(root(), 1).querySelector('app-progress-bar')).toBeNull();
    });

    it.each(['Failed', 'Cancelled'] as const)('labels %s totals as historical', async (status) => {
      await setup(of(paged([{ ...campaign(1, status), raisedAmount: 400, percentFunded: 40 }])));
      settle();

      expect(text(cell(root(), 1))).toContain('pledged of');
      expect(text(cell(root(), 1))).toContain('not funds held');
      expect(text(cell(root(), 1))).not.toContain('raised');
      expect(cell(root(), 1).querySelector('app-progress-bar')).toBeNull();
    });
  });
});

