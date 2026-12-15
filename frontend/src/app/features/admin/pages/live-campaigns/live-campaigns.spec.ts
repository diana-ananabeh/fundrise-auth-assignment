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
import { LiveCampaigns } from './live-campaigns';

describe('LiveCampaigns', () => {
  let fixture: ComponentFixture<LiveCampaigns>;
  let component: LiveCampaigns;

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
    fixture = TestBed.createComponent(LiveCampaigns);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  function selectCampaign(): void {
    component.openCancel(campaign);
  }

  beforeEach(async () => {
    vi.resetAllMocks();

    HTMLDialogElement.prototype.showModal = function () {
      this.setAttribute('open', '');
    };

    HTMLDialogElement.prototype.close = function () {
      this.removeAttribute('open');
    };

    service.getLiveCampaigns.mockReturnValue(of(result([campaign, secondCampaign])));

    service.cancel.mockReturnValue(of(cancelled));

    await TestBed.configureTestingModule({
      imports: [LiveCampaigns],
      providers: [
        { provide: AdminCampaignsService, useValue: service },
        { provide: ToastService, useValue: toast },
      ],
    }).compileComponents();
  });

  it('should load and render live campaigns', () => {
    create();

    expect(service.getLiveCampaigns).toHaveBeenCalledWith(1, 10);
    expect(component.rows()).toHaveLength(2);
    expect(component.totalCount()).toBe(2);
    expect(component.loading()).toBe(false);
    expect(fixture.nativeElement.textContent).toContain(campaign.title);
  });

  it('should display loading state', () => {
    service.getLiveCampaigns.mockReturnValue(new Subject());

    create();

    expect(component.loading()).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('Loading live campaigns');
  });

  it('should display empty state', () => {
    service.getLiveCampaigns.mockReturnValue(of(result([], 1, 0)));

    create();

    expect(component.rows()).toEqual([]);
    expect(fixture.nativeElement.textContent).toContain('No live campaigns');
  });

  it('should display a loading error and allow retry', () => {
    service.getLiveCampaigns.mockReturnValueOnce(
      throwError(() => new HttpErrorResponse({ status: 0 })),
    );

    create();

    expect(component.loading()).toBe(false);
    expect(component.error()).toContain('Unable to connect');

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
    selectCampaign();
    fixture.detectChanges();

    expect(component.selected()).toEqual(campaign);
    expect(fixture.nativeElement.textContent).toContain('Cancellation reason');
  });

  it('should close the dialog without cancelling', () => {
    create();
    selectCampaign();

    component.closeDialog();

    expect(component.selected()).toBeNull();
    expect(service.cancel).not.toHaveBeenCalled();
  });

  it('should reject whitespace-only reasons', () => {
    create();
    selectCampaign();

    component.confirmCancel('   ');

    expect(service.cancel).not.toHaveBeenCalled();
    expect(component.cancelError()).toContain('required');
  });

  it('should reject reasons longer than 1000 characters', () => {
    create();
    selectCampaign();

    component.confirmCancel('a'.repeat(1001));

    expect(service.cancel).not.toHaveBeenCalled();
    expect(component.cancelError()).toContain('1000');
  });

  it('should accept a trimmed reason of exactly 1000 characters', () => {
    create();
    selectCampaign();

    component.confirmCancel('  ' + 'a'.repeat(1000) + '  ');

    expect(service.cancel).toHaveBeenCalledWith(6, 'a'.repeat(1000));
  });

  it('should remove a cancelled campaign and reload automatically', () => {
    create();
    selectCampaign();

    service.getLiveCampaigns.mockReturnValue(of(result([secondCampaign])));

    component.confirmCancel('  Admin test  ');

    expect(service.cancel).toHaveBeenCalledWith(6, 'Admin test');
    expect(component.rows()).toEqual([secondCampaign]);
    expect(component.totalCount()).toBe(1);
    expect(component.busyId()).toBeNull();
    expect(component.selected()).toBeNull();
    expect(service.getLiveCampaigns).toHaveBeenCalledTimes(2);
    expect(toast.showSuccess).toHaveBeenCalledWith(expect.stringContaining('background'));
  });

  it('should prevent duplicate cancellation requests', () => {
    const pending = new Subject<CampaignResponse>();

    service.cancel.mockReturnValue(pending);

    create();
    selectCampaign();

    component.confirmCancel('Admin test');

    expect(component.busyId()).toBe(6);

    component.openCancel(secondCampaign);
    component.confirmCancel('Duplicate request');

    expect(service.cancel).toHaveBeenCalledTimes(1);
    expect(component.selected()).toBeNull();

    pending.next(cancelled);
    pending.complete();

    expect(component.busyId()).toBeNull();
  });

  it('should handle cancellation errors and reconcile the list', () => {
    service.cancel.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 0 })));

    create();
    selectCampaign();

    component.confirmCancel('Admin test');

    expect(component.cancelError()).toContain('Unable to connect');
    expect(component.rows()).toHaveLength(2);
    expect(component.busyId()).toBeNull();
    expect(service.getLiveCampaigns).toHaveBeenCalledTimes(2);
    expect(service.cancel).toHaveBeenCalledTimes(1);
    expect(toast.showSuccess).not.toHaveBeenCalled();
  });

  it('should not report success when cancellation is unconfirmed', () => {
    service.cancel.mockReturnValue(of({ ...cancelled, status: 'Live' }));

    create();
    selectCampaign();

    component.confirmCancel('Admin test');

    expect(component.cancelError()).toContain('Cancellation could not be confirmed');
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
});
