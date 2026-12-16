import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { of, Subject, throwError } from 'rxjs';
import { vi } from 'vitest';
import type {
  CampaignListItemResponse,
  CampaignResponse,
} from '../../../../core/models/campaign.models';
import type { PagedResult } from '../../../../core/models/paged-result';
import { ToastService } from '../../../../core/toast/toast.service';
import { AdminCampaignsService } from '../../services/admin-campaigns.service';
import { LiveCampaignsComponent } from './live-campaigns.component';

describe('LiveCampaignsComponent', () => {
  let fixture: ComponentFixture<LiveCampaignsComponent>;
  let component: LiveCampaignsComponent;

  const originalShowModal = Object.getOwnPropertyDescriptor(
    HTMLDialogElement.prototype,
    'showModal',
  );

  const originalClose = Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, 'close');

  const campaign = {
    id: 6,
    title: 'Mobile Health Clinic',
    ownerName: 'Demo Owner',
    raisedAmount: 30,
    goal: 6000,
    backersCount: 1,
    status: 'Live',
    endDate: '2027-01-02T00:00:00Z',
  } as CampaignListItemResponse;

  const secondCampaign = {
    ...campaign,
    id: 7,
    title: 'Support Local Artisans',
  };

  const cancelled = {
    id: 6,
    status: 'Cancelled',
  } as CampaignResponse;

  const service = {
    getLiveCampaigns: vi.fn(),
    cancel: vi.fn(),
  };

  const toast = {
    showSuccess: vi.fn(),
    showError: vi.fn(),
  };

  function result(
    items: CampaignListItemResponse[],
    page = 1,
    totalPages = 1,
    totalCount = items.length,
  ): PagedResult<CampaignListItemResponse> {
    return {
      items,
      page,
      pageSize: 10,
      totalPages,
      totalCount,
    };
  }

  function create(): void {
    fixture = TestBed.createComponent(LiveCampaignsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  function selectCampaign(): void {
    component.openCancel(campaign);
    fixture.detectChanges();
  }

  function getDialog(): HTMLDialogElement {
    return fixture.nativeElement.querySelector('dialog');
  }

  function getReasonField(): HTMLTextAreaElement {
    return getDialog().querySelector('textarea')!;
  }

  function getConfirmButton(): HTMLButtonElement {
    return getDialog().querySelector('.btn-danger')!;
  }

  function getCancelButton(): HTMLButtonElement {
    return getDialog().querySelector('.btn-outline-secondary')!;
  }

  function enterReason(reason: string): void {
    const field = getReasonField();

    field.value = reason;
    field.dispatchEvent(new Event('input', { bubbles: true }));

    fixture.detectChanges();
  }

  function submitReason(reason: string): void {
    enterReason(reason);
    getConfirmButton().click();
    fixture.detectChanges();
  }

  beforeEach(async () => {
    vi.resetAllMocks();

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

    service.getLiveCampaigns.mockReturnValue(of(result([campaign, secondCampaign])));

    service.cancel.mockReturnValue(of(cancelled));

    await TestBed.configureTestingModule({
      imports: [LiveCampaignsComponent],
      providers: [
        { provide: AdminCampaignsService, useValue: service },
        { provide: ToastService, useValue: toast },
      ],
    }).compileComponents();
  });

  afterEach(() => {
    fixture?.destroy();

    if (originalShowModal) {
      Object.defineProperty(HTMLDialogElement.prototype, 'showModal', originalShowModal);
    } else {
      Reflect.deleteProperty(HTMLDialogElement.prototype, 'showModal');
    }

    if (originalClose) {
      Object.defineProperty(HTMLDialogElement.prototype, 'close', originalClose);
    } else {
      Reflect.deleteProperty(HTMLDialogElement.prototype, 'close');
    }

    vi.restoreAllMocks();
  });

  it('should load and render live campaigns', () => {
    create();

    expect(service.getLiveCampaigns).toHaveBeenCalledWith(1, 10);
    expect(component.rows()).toHaveLength(2);
    expect(component.totalCount()).toBe(2);
    expect(component.loading()).toBe(false);
    expect(fixture.nativeElement.textContent).toContain(campaign.title);

    expect(fixture.nativeElement.querySelectorAll('app-status-badge').length).toBe(2);
  });

  it('should render the background refund warning', () => {
    create();

    const warning = fixture.nativeElement.querySelector('.alert-warning[role="note"]');

    expect(warning).not.toBeNull();
    expect(warning.textContent).toContain('All paid pledges will be refunded');
    expect(warning.textContent).toContain('background');
    expect(warning.textContent).toContain(
      'Cancellation does not mean that refunds have already completed.',
    );
  });

  it('should display loading state', () => {
    service.getLiveCampaigns.mockReturnValue(new Subject());

    create();

    expect(component.loading()).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('Loading live campaigns');

    expect(fixture.nativeElement.querySelector('app-state-message')).not.toBeNull();
  });

  it('should display empty state', () => {
    service.getLiveCampaigns.mockReturnValue(of(result([], 1, 0)));

    create();

    expect(component.rows()).toEqual([]);
    expect(fixture.nativeElement.textContent).toContain('No live campaigns');

    expect(fixture.nativeElement.querySelector('app-state-message')).not.toBeNull();
  });

  it('should display a loading error and allow retry', () => {
    service.getLiveCampaigns.mockReturnValueOnce(
      throwError(() => new HttpErrorResponse({ status: 0 })),
    );

    create();

    expect(component.loading()).toBe(false);
    expect(component.error()).toContain('Unable to connect');

    expect(fixture.nativeElement.querySelector('app-state-message')).not.toBeNull();

    component.reload();

    expect(component.error()).toBeNull();
    expect(component.rows()).toHaveLength(2);
  });

  it('should request the selected server-side page', () => {
    service.getLiveCampaigns.mockReturnValueOnce(of(result([campaign], 1, 2, 11)));

    create();

    service.getLiveCampaigns.mockReturnValue(of(result([secondCampaign], 2, 2, 11)));

    component.changePage(2);

    expect(component.page()).toBe(2);
    expect(service.getLiveCampaigns).toHaveBeenLastCalledWith(2, 10);
    expect(component.rows()).toEqual([secondCampaign]);
  });

  it('should preserve existing rows and pagination during refresh', () => {
    create();

    const pending = new Subject<PagedResult<CampaignListItemResponse>>();

    service.getLiveCampaigns.mockReturnValue(pending);

    const table = fixture.nativeElement.querySelector('table');
    const pagination = fixture.nativeElement.querySelector('app-pagination');

    component.reload();
    fixture.detectChanges();

    expect(component.loading()).toBe(true);
    expect(component.rows()).toHaveLength(2);
    expect(fixture.nativeElement.querySelector('table')).toBe(table);

    expect(fixture.nativeElement.querySelector('app-pagination')).toBe(pagination);

    expect(fixture.nativeElement.textContent).toContain('Refreshing live campaigns');

    pending.next(result([secondCampaign]));
    pending.complete();

    fixture.detectChanges();

    expect(component.loading()).toBe(false);
    expect(component.rows()).toEqual([secondCampaign]);
  });

  it('should ignore invalid and unchanged pages', () => {
    create();

    component.changePage(0);
    component.changePage(2);
    component.changePage(1);
    component.changePage(1.5);

    expect(service.getLiveCampaigns).toHaveBeenCalledTimes(1);
  });

  it('should open the confirmation dialog', () => {
    create();

    const button: HTMLButtonElement = fixture.nativeElement.querySelector(
      'button[aria-label="Cancel Mobile Health Clinic"]',
    );

    button.click();
    fixture.detectChanges();

    expect(component.selected()).toEqual(campaign);
    expect(getDialog().open).toBe(true);
    expect(getDialog().textContent).toContain('Cancellation reason');
    expect(getDialog().textContent).toContain('background processing');
  });

  it('should close the dialog without cancelling', () => {
    create();
    selectCampaign();

    getCancelButton().click();
    fixture.detectChanges();

    expect(component.selected()).toBeNull();
    expect(getDialog().open).toBe(false);
    expect(service.cancel).not.toHaveBeenCalled();
  });

  it('should reject whitespace-only reasons', () => {
    create();
    selectCampaign();

    component.confirmCancel('   ');

    expect(service.cancel).not.toHaveBeenCalled();
    expect(component.cancelError()).toContain('required');
    expect(component.selected()).toEqual(campaign);
  });

  it('should reject reasons longer than 1000 characters', () => {
    create();
    selectCampaign();

    component.confirmCancel('a'.repeat(1001));

    expect(service.cancel).not.toHaveBeenCalled();
    expect(component.cancelError()).toContain('1000');
    expect(component.selected()).toEqual(campaign);
  });

  it('should enforce maxlength and validation in the dialog', () => {
    create();
    selectCampaign();

    expect(getReasonField().maxLength).toBe(1000);
    expect(getConfirmButton().disabled).toBe(true);

    enterReason('   ');

    expect(getConfirmButton().disabled).toBe(true);

    enterReason('a'.repeat(1001));

    expect(getConfirmButton().disabled).toBe(true);
    expect(getDialog().textContent).toContain('cannot exceed 1000');

    getConfirmButton().click();

    expect(service.cancel).not.toHaveBeenCalled();
    expect(getDialog().open).toBe(true);
  });

  it('should accept a trimmed reason of exactly 1000 characters', () => {
    create();
    selectCampaign();

    component.confirmCancel('  ' + 'a'.repeat(1000) + '  ');

    expect(service.cancel).toHaveBeenCalledWith(6, 'a'.repeat(1000));
  });

  it('should allow exactly 1000 characters through the dialog', () => {
    create();
    selectCampaign();

    enterReason('a'.repeat(1000));

    expect(getConfirmButton().disabled).toBe(false);

    getConfirmButton().click();
    fixture.detectChanges();

    expect(service.cancel).toHaveBeenCalledWith(6, 'a'.repeat(1000));
    expect(getDialog().open).toBe(false);
  });

  it('should remove a cancelled campaign and reload automatically', () => {
    create();
    selectCampaign();

    service.getLiveCampaigns.mockReturnValue(of(result([secondCampaign])));

    submitReason('  Admin test  ');

    expect(service.cancel).toHaveBeenCalledWith(6, 'Admin test');
    expect(component.rows()).toEqual([secondCampaign]);
    expect(component.totalCount()).toBe(1);
    expect(component.busyId()).toBeNull();
    expect(component.selected()).toBeNull();
    expect(getDialog().open).toBe(false);
    expect(service.getLiveCampaigns).toHaveBeenCalledTimes(2);

    expect(toast.showSuccess).toHaveBeenCalledWith(expect.stringContaining('background'));
  });

  it('should prevent duplicate cancellation requests through the DOM', () => {
    const pending = new Subject<CampaignResponse>();

    service.cancel.mockReturnValue(pending);

    create();
    selectCampaign();

    enterReason('Admin test');

    const button = getConfirmButton();

    button.click();
    button.click();

    fixture.detectChanges();

    expect(component.busyId()).toBe(6);
    expect(component.selected()).toEqual(campaign);
    expect(getDialog().open).toBe(true);
    expect(button.disabled).toBe(true);

    button.click();

    component.openCancel(secondCampaign);
    component.confirmCancel('Duplicate request');

    expect(service.cancel).toHaveBeenCalledTimes(1);

    service.getLiveCampaigns.mockReturnValue(of(result([secondCampaign])));

    pending.next(cancelled);
    pending.complete();

    fixture.detectChanges();

    expect(component.busyId()).toBeNull();
    expect(component.selected()).toBeNull();
    expect(getDialog().open).toBe(false);
  });

  it('should prevent dialog dismissal while cancellation is pending', () => {
    const pending = new Subject<CampaignResponse>();

    service.cancel.mockReturnValue(pending);

    create();
    selectCampaign();

    submitReason('Admin test');

    expect(getCancelButton().disabled).toBe(true);
    expect(getConfirmButton().disabled).toBe(true);
    expect(getReasonField().disabled).toBe(true);

    getCancelButton().click();

    const escapeEvent = new Event('cancel', {
      cancelable: true,
    });

    getDialog().dispatchEvent(escapeEvent);

    getDialog().dispatchEvent(new MouseEvent('click', { bubbles: true }));

    component.closeDialog();

    fixture.detectChanges();

    expect(escapeEvent.defaultPrevented).toBe(true);
    expect(getDialog().open).toBe(true);
    expect(component.selected()).toEqual(campaign);
    expect(getReasonField().value).toBe('Admin test');

    service.getLiveCampaigns.mockReturnValue(of(result([secondCampaign])));

    pending.next(cancelled);
    pending.complete();

    fixture.detectChanges();

    expect(getDialog().open).toBe(false);
  });

  it('should handle network errors and preserve the entered reason', () => {
    service.cancel.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 0 })));

    create();
    selectCampaign();

    submitReason('Admin test');

    expect(component.cancelError()).toContain('Unable to connect');
    expect(component.rows()).toHaveLength(2);
    expect(component.busyId()).toBeNull();
    expect(component.selected()).toEqual(campaign);
    expect(getDialog().open).toBe(true);
    expect(getReasonField().value).toBe('Admin test');
    expect(getReasonField().disabled).toBe(false);
    expect(getConfirmButton().disabled).toBe(false);

    expect(getDialog().querySelector('[role="alert"]')?.textContent).toContain('Unable to connect');

    expect(service.getLiveCampaigns).toHaveBeenCalledTimes(2);
    expect(service.cancel).toHaveBeenCalledTimes(1);
    expect(toast.showSuccess).not.toHaveBeenCalled();
  });

  it('should display a 400 reason validation error inside the dialog', () => {
    service.cancel.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 400,
            error: {
              detail: 'Validation failed.',
              errors: {
                reason: ['The cancellation reason is invalid.'],
              },
            },
          }),
      ),
    );

    create();
    selectCampaign();

    submitReason('Admin test');

    expect(component.cancelError()).toContain('The cancellation reason is invalid.');

    expect(getDialog().querySelector('[role="alert"]')?.textContent).toContain(
      'The cancellation reason is invalid.',
    );

    expect(getDialog().open).toBe(true);
    expect(getReasonField().value).toBe('Admin test');
    expect(component.busyId()).toBeNull();
    expect(service.getLiveCampaigns).toHaveBeenCalledTimes(2);
    expect(toast.showSuccess).not.toHaveBeenCalled();
  });

  it.each([
    [404, 'Campaign was not found.'],
    [409, 'Campaign is no longer live.'],
  ])('should reconcile stale campaigns after a %i response', (status, detail) => {
    service.cancel.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status,
            error: { detail },
          }),
      ),
    );

    create();
    selectCampaign();

    service.getLiveCampaigns.mockReturnValue(of(result([secondCampaign])));

    submitReason('Admin test');

    expect(component.cancelError()).toContain(detail);
    expect(component.rows()).toEqual([secondCampaign]);
    expect(component.selected()).toEqual(campaign);
    expect(component.busyId()).toBeNull();
    expect(getDialog().open).toBe(true);
    expect(getReasonField().value).toBe('Admin test');

    expect(getDialog().querySelector('[role="alert"]')?.textContent).toContain(detail);

    expect(service.getLiveCampaigns).toHaveBeenCalledTimes(2);
    expect(toast.showSuccess).not.toHaveBeenCalled();

    // A stale campaign must not be submitted again.
    getConfirmButton().click();
    fixture.detectChanges();

    expect(service.cancel).toHaveBeenCalledTimes(1);
    expect(component.cancelError()).toContain('no longer available');
  });

  it('should allow retry after a recoverable cancellation error', () => {
    service.cancel.mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 0 })));

    create();
    selectCampaign();

    submitReason('Admin test');

    expect(getDialog().open).toBe(true);
    expect(getReasonField().value).toBe('Admin test');

    service.getLiveCampaigns.mockReturnValue(of(result([secondCampaign])));

    getConfirmButton().click();
    fixture.detectChanges();

    expect(service.cancel).toHaveBeenCalledTimes(2);
    expect(service.cancel).toHaveBeenLastCalledWith(6, 'Admin test');
    expect(component.cancelError()).toBeNull();
    expect(getDialog().open).toBe(false);
    expect(component.rows()).toEqual([secondCampaign]);
  });

  it('should clear cancellation errors when the dialog closes', () => {
    service.cancel.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 0 })));

    create();
    selectCampaign();

    submitReason('Admin test');

    expect(component.cancelError()).not.toBeNull();

    getCancelButton().click();
    fixture.detectChanges();

    expect(component.cancelError()).toBeNull();
    expect(component.selected()).toBeNull();

    selectCampaign();

    expect(getReasonField().value).toBe('');
    expect(getDialog().querySelector('[role="alert"]')).toBeNull();
  });

  it('should handle confirmed cancellation when refund queueing fails with 502', () => {
    service.cancel.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 502,
            error: {
              detail:
                'Campaign 6 was cancelled, but its refunds could not be queued. ' +
                'The campaign stays Cancelled. Queue the refunds again with ' +
                'POST /api/dev/refunds/6.',
            },
          }),
      ),
    );

    create();
    selectCampaign();

    service.getLiveCampaigns.mockReturnValue(of(result([secondCampaign])));

    submitReason('Admin test');

    expect(component.rows()).toEqual([secondCampaign]);
    expect(component.selected()).toBeNull();
    expect(component.cancelError()).toBeNull();
    expect(component.busyId()).toBeNull();
    expect(getDialog().open).toBe(false);
    expect(service.getLiveCampaigns).toHaveBeenCalledTimes(2);

    expect(toast.showSuccess).not.toHaveBeenCalled();

    expect(toast.showError).toHaveBeenCalledWith(
      expect.stringContaining('refunds could not be queued'),
    );

    expect(toast.showError.mock.calls[0][0]).not.toContain('/api/dev/refunds');

    expect(fixture.nativeElement.textContent).not.toContain('/api/dev/refunds');
  });

  it('should not assume cancellation succeeded for an unrelated 502', () => {
    service.cancel.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 502,
            error: {
              detail: 'Bad gateway.',
            },
          }),
      ),
    );

    create();
    selectCampaign();

    submitReason('Admin test');

    expect(component.cancelError()).toContain('Cancellation could not be confirmed');

    expect(component.selected()).toEqual(campaign);
    expect(getDialog().open).toBe(true);
    expect(getReasonField().value).toBe('Admin test');
    expect(component.busyId()).toBeNull();
    expect(service.getLiveCampaigns).toHaveBeenCalledTimes(2);
    expect(toast.showSuccess).not.toHaveBeenCalled();
  });

  it('should not report success when cancellation is unconfirmed', () => {
    service.cancel.mockReturnValue(of({ ...cancelled, status: 'Live' }));

    create();
    selectCampaign();

    submitReason('Admin test');

    expect(component.cancelError()).toContain('Cancellation could not be confirmed');

    expect(component.selected()).toEqual(campaign);
    expect(getDialog().open).toBe(true);
    expect(getReasonField().value).toBe('Admin test');
    expect(toast.showSuccess).not.toHaveBeenCalled();
    expect(service.getLiveCampaigns).toHaveBeenCalledTimes(2);
  });

  it('should return to the previous page after cancelling its last row', () => {
    service.getLiveCampaigns.mockReturnValueOnce(of(result([secondCampaign], 1, 2, 11)));

    create();

    service.getLiveCampaigns.mockReturnValueOnce(of(result([campaign], 2, 2, 11)));

    component.changePage(2);
    selectCampaign();

    service.getLiveCampaigns
      .mockReturnValueOnce(of(result([], 2, 1, 10)))
      .mockReturnValueOnce(of(result([secondCampaign], 1, 1, 10)));

    component.confirmCancel('Admin test');

    expect(component.page()).toBe(1);
    expect(component.rows()).toEqual([secondCampaign]);
    expect(service.getLiveCampaigns).toHaveBeenLastCalledWith(1, 10);
  });

  it('should reject campaigns that are not live or not in the list', () => {
    create();

    component.openCancel({
      ...campaign,
      status: 'Cancelled',
    });

    expect(component.selected()).toBeNull();

    component.openCancel({
      ...campaign,
      id: 999,
    });

    expect(component.selected()).toBeNull();
    expect(service.cancel).not.toHaveBeenCalled();
  });

  it('should ignore confirmation without a selected campaign', () => {
    create();

    component.confirmCancel('Admin test');

    expect(service.cancel).not.toHaveBeenCalled();
  });

  it('should remove the cancelled row before the reload completes', () => {
    create();
    selectCampaign();

    const pending = new Subject<PagedResult<CampaignListItemResponse>>();
    service.getLiveCampaigns.mockReturnValue(pending);

    submitReason('Admin test');

    expect(component.loading()).toBe(true);
    expect(component.rows()).toEqual([secondCampaign]);
    expect(component.selected()).toBeNull();
    expect(fixture.nativeElement.textContent).not.toContain(campaign.title);

    pending.next(result([secondCampaign]));
    pending.complete();

    fixture.detectChanges();

    expect(component.loading()).toBe(false);
    expect(component.totalCount()).toBe(1);
  });

  it('should clear the cancellation error when the reason is edited', () => {
    service.cancel.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 0 })));

    create();
    selectCampaign();
    submitReason('Admin test');

    expect(component.cancelError()).not.toBeNull();
    expect(getDialog().querySelector('[role="alert"]')).not.toBeNull();

    enterReason('Updated cancellation reason');

    expect(component.cancelError()).toBeNull();
    expect(getDialog().querySelector('[role="alert"]')).toBeNull();
    expect(getReasonField().value).toBe('Updated cancellation reason');
    expect(getDialog().open).toBe(true);
    expect(service.cancel).toHaveBeenCalledTimes(1);
  });

  it('should disable confirmation while reconciling the campaign list', () => {
    service.cancel.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 0 })));

    create();
    selectCampaign();

    const pending = new Subject<PagedResult<CampaignListItemResponse>>();
    service.getLiveCampaigns.mockReturnValue(pending);

    submitReason('Admin test');

    expect(component.loading()).toBe(true);
    expect(component.busyId()).toBeNull();
    expect(getConfirmButton().disabled).toBe(true);
    expect(getCancelButton().disabled).toBe(false);
    expect(getReasonField().disabled).toBe(false);

    getConfirmButton().click();

    expect(service.cancel).toHaveBeenCalledTimes(1);

    pending.next(result([campaign, secondCampaign]));
    pending.complete();

    fixture.detectChanges();

    expect(component.loading()).toBe(false);
    expect(getConfirmButton().disabled).toBe(false);
    expect(getReasonField().value).toBe('Admin test');
  });
});
