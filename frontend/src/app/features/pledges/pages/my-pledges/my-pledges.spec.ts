import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpErrorResponse, HttpResponse } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { of, throwError, Subject } from 'rxjs';
import { vi } from 'vitest';

import { MyPledges } from './my-pledges';
import { PledgesService } from '../../services/pledges.service';
import { ToastService } from '../../../../core/toast/toast.service';
import type { MyPledgeResponse } from '../../../../core/models/pledge.models';

describe('MyPledges', () => {
  let component: MyPledges;
  let fixture: ComponentFixture<MyPledges>;

  const service = {
    getMyPledges: vi.fn(),
    downloadReceipt: vi.fn(),
  };

  const toast = {
    showSuccess: vi.fn(),
  };

  const paidPledge: MyPledgeResponse = {
    pledgeId: 1,
    campaignId: 10,
    campaignTitle: 'Test Campaign',
    amount: 50,
    rewardTitle: 'Basic Reward',
    status: 'Paid',
    createdAt: '2026-12-15T10:00:00Z',
    paidAt: '2026-12-15T10:05:00Z',
    canDownloadReceipt: true,
  };

  beforeEach(async () => {
    vi.resetAllMocks();

    service.getMyPledges.mockReturnValue(of([]));

    await TestBed.configureTestingModule({
      imports: [MyPledges],
      providers: [
        provideRouter([]),
        { provide: PledgesService, useValue: service },
        { provide: ToastService, useValue: toast },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(MyPledges);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    fixture.detectChanges();
    expect(component).toBeTruthy();
  });

  it('should load current user pledges', () => {
    service.getMyPledges.mockReturnValue(of([paidPledge]));

    fixture.detectChanges();

    expect(component.pledges()).toEqual([paidPledge]);
    expect(component.loading()).toBe(false);
    expect(service.getMyPledges).toHaveBeenCalledTimes(1);
  });

  it('should display the campaign and receipt button', () => {
    service.getMyPledges.mockReturnValue(of([paidPledge]));

    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Test Campaign');
    expect(fixture.nativeElement.textContent).toContain('$50.00');
    expect(fixture.nativeElement.querySelector('tbody button')).toBeTruthy();
  });

  it('should display an empty state', () => {
    fixture.detectChanges();

    expect(component.pledges()).toEqual([]);
    expect(fixture.nativeElement.textContent).toContain('No pledges yet');
  });

  it('should display loading state', () => {
    const pending = new Subject<MyPledgeResponse[]>();

    service.getMyPledges.mockReturnValue(pending);

    fixture.detectChanges();

    expect(component.loading()).toBe(true);

    pending.next([paidPledge]);
    pending.complete();

    expect(component.loading()).toBe(false);
  });

  it('should handle API errors', () => {
    service.getMyPledges.mockReturnValue(
      throwError(() => new HttpErrorResponse({
        status: 500,
        error: { detail: 'Unable to load pledges.' },
      })),
    );

    fixture.detectChanges();

    expect(component.error()).toBe('Unable to load pledges.');
    expect(component.loading()).toBe(false);
  });

  it('should retry loading after an error', () => {
    service.getMyPledges.mockReturnValueOnce(
      throwError(() => new HttpErrorResponse({ status: 500 })),
    );

    fixture.detectChanges();

    service.getMyPledges.mockReturnValue(of([paidPledge]));

    component.loadPledges();

    expect(component.error()).toBe('');
    expect(component.pledges()).toEqual([paidPledge]);
  });

  it('should map all pledge statuses to badge classes', () => {
    expect(component.badgeClass('Pending')).toBe('bg-warning text-dark');
    expect(component.badgeClass('Paid')).toBe('bg-success');
    expect(component.badgeClass('Failed')).toBe('bg-danger');
    expect(component.badgeClass('Refunded')).toBe('bg-info text-dark');
  });

  it('should display refunded pledges', () => {
    service.getMyPledges.mockReturnValue(of([
      {
        ...paidPledge,
        status: 'Refunded',
        canDownloadReceipt: false,
      },
    ]));

    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Refunded');
    expect(fixture.nativeElement.querySelector('tbody button')).toBeNull();
  });

  it('should prevent unavailable receipt downloads', () => {
    component.downloadReceipt({
      ...paidPledge,
      canDownloadReceipt: false,
    });

    expect(service.downloadReceipt).not.toHaveBeenCalled();
  });

  it('should prevent duplicate receipt requests', () => {
    const pending = new Subject<HttpResponse<Blob>>();

    service.downloadReceipt.mockReturnValue(pending);

    component.downloadReceipt(paidPledge);
    component.downloadReceipt(paidPledge);

    expect(component.downloadingId()).toBe(1);
    expect(service.downloadReceipt).toHaveBeenCalledTimes(1);

    pending.complete();

    expect(component.downloadingId()).toBeNull();
  });

  it('should reject an empty receipt', () => {
    service.downloadReceipt.mockReturnValue(
      of(new HttpResponse({
        body: new Blob([], { type: 'application/pdf' }),
      })),
    );

    component.downloadReceipt(paidPledge);

    expect(component.downloadError()).toBe('The receipt file is empty.');
    expect(component.downloadingId()).toBeNull();
  });

  it('should reject an invalid receipt format', () => {
    service.downloadReceipt.mockReturnValue(
      of(new HttpResponse({
        body: new Blob(['invalid'], { type: 'text/html' }),
      })),
    );

    component.downloadReceipt(paidPledge);

    expect(component.downloadError()).toBe('Invalid receipt file format.');
  });

  it('should handle receipt access errors', async () => {
    service.downloadReceipt.mockReturnValue(
      throwError(() => new HttpErrorResponse({
        status: 403,
        error: { detail: 'Access denied.' },
      })),
    );

    component.downloadReceipt(paidPledge);

    await Promise.resolve();

    expect(component.downloadError()).toBe('Access denied.');
    expect(component.downloadingId()).toBeNull();
  });
  it('should parse Blob ProblemDetails when receipt download fails', async () => {
  const body = JSON.stringify({
    title: 'Resource not found',
    status: 404,
    detail: 'Pledge not found.',
  });

  const blob = new Blob([body], {
    type: 'application/problem+json',
  });

  service.downloadReceipt.mockReturnValue(
    throwError(() => new HttpErrorResponse({
      status: 404,
      error: blob,
    })),
  );

  component.downloadReceipt(paidPledge);

  await vi.waitFor(() => {
    expect(component.downloadError()).toBe('Pledge not found.');
    expect(component.downloadingId()).toBeNull();
  });
});
});