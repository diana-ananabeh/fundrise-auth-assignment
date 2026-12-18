import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, Subject, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AuditLogResponse } from '../../../../core/models/admin.models';
import type { PagedResult } from '../../../../core/models/paged-result';
import { AuditLogsService } from '../../services/audit-logs.service';
import { AuditLogs } from './audit-logs';

describe('AuditLogs', () => {
  let fixture: ComponentFixture<AuditLogs>;
  let component: AuditLogs;

  const log: AuditLogResponse = {
    id: 1,
    userId: 5,
    userEmail: 'admin@example.com',
    action: 'CategoryCreated',
    entityType: 'Category',
    entityId: 10,
    details: 'Category created: Education',
    createdAt: '2026-12-18T08:00:00Z',
  };

  const result: PagedResult<AuditLogResponse> = {
    items: [log],
    totalCount: 45,
    page: 1,
    pageSize: 20,
    totalPages: 3,
  };

  const service = {
    getAuditLogs: vi.fn(),
  };

  beforeEach(async () => {
    service.getAuditLogs.mockReset();
    service.getAuditLogs.mockReturnValue(of(result));

    await TestBed.configureTestingModule({
      imports: [AuditLogs],
      providers: [
        { provide: AuditLogsService, useValue: service },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(AuditLogs);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should load the first page on initialization', () => {
    expect(service.getAuditLogs).toHaveBeenCalledExactlyOnceWith({
      page: 1,
      pageSize: 20,
    });

    expect(component.logs()).toEqual([log]);
    expect(component.totalCount()).toBe(45);
    expect(component.totalPages()).toBe(3);
  });

  it('should render the audit log columns and data', () => {
    const text = fixture.nativeElement.textContent;

    for (const value of [
      'Time (Local)',
      'User',
      'Action',
      'Entity',
      'Details',
      'admin@example.com',
      'Category Created',
      'Category created: Education',
    ]) {
      expect(text).toContain(value);
    }
  });

  it('should expose all supported actions', () => {
    expect(component.actions.map(item => item.value)).toEqual([
      'UserRoleChanged',
      'UserDeactivated',
      'CampaignApproved',
      'CampaignRejected',
      'CampaignCancelled',
      'CategoryCreated',
      'CategoryUpdated',
      'CategoryDeleted',
      'PledgeRefunded',
    ]);
  });

  it('should apply filters and convert local dates to UTC', () => {
    component.form.setValue({
      userId: 5,
      action: 'CategoryCreated',
      from: '2026-12-01T08:00',
      to: '2026-12-18T10:00',
    });

    component.applyFilters();

    expect(service.getAuditLogs).toHaveBeenLastCalledWith({
      userId: 5,
      action: 'CategoryCreated',
      from: new Date('2026-12-01T08:00').toISOString(),
      to: new Date('2026-12-18T10:00').toISOString(),
      page: 1,
      pageSize: 20,
    });
  });

  it.each([0, -1, 1.5, 2147483648])(
    'should reject invalid user ID %s',
    userId => {
      component.form.controls.userId.setValue(userId);
      component.applyFilters();

      expect(component.filterError()).toContain('User ID');
      expect(service.getAuditLogs).toHaveBeenCalledTimes(1);
    },
  );

  it('should reject an invalid action', () => {
    component.form.controls.action.setValue('UnknownAction');
    component.applyFilters();

    expect(component.filterError()).toContain('valid action');
    expect(service.getAuditLogs).toHaveBeenCalledTimes(1);
  });

  it('should reject reversed date ranges', () => {
    component.form.patchValue({
      from: '2026-12-18T10:00',
      to: '2026-12-01T08:00',
    });

    component.applyFilters();

    expect(component.filterError()).toContain('earlier');
    expect(service.getAuditLogs).toHaveBeenCalledTimes(1);
  });

  it('should allow a single date boundary', () => {
    component.form.controls.from.setValue('2026-12-01T08:00');
    component.applyFilters();

    expect(service.getAuditLogs).toHaveBeenLastCalledWith(
      expect.objectContaining({
        from: new Date('2026-12-01T08:00').toISOString(),
        to: null,
      }),
    );
  });

  it('should preserve applied filters during pagination', () => {
    component.form.controls.action.setValue('CategoryCreated');
    component.applyFilters();

    component.form.controls.action.setValue('CategoryDeleted');

    service.getAuditLogs.mockReturnValue(of({ ...result, page: 2 }));
    component.changePage(2);

    expect(service.getAuditLogs).toHaveBeenLastCalledWith(
      expect.objectContaining({
        action: 'CategoryCreated',
        page: 2,
        pageSize: 20,
      }),
    );

    expect(component.page()).toBe(2);
  });

  it('should reset pagination when applying new filters', () => {
    service.getAuditLogs.mockReturnValue(of({ ...result, page: 2 }));
    component.changePage(2);

    service.getAuditLogs.mockReturnValue(of(result));
    component.applyFilters();

    expect(component.page()).toBe(1);
    expect(service.getAuditLogs).toHaveBeenLastCalledWith(
      expect.objectContaining({ page: 1 }),
    );
  });

  it('should ignore invalid page numbers', () => {
    for (const page of [0, -1, 1, 4, 1.5]) {
      component.changePage(page);
    }

    expect(service.getAuditLogs).toHaveBeenCalledTimes(1);
  });

  it('should clear filters and return to page one', () => {
    component.form.controls.userId.setValue(5);
    component.applyFilters();
    component.clearFilters();

    expect(component.form.getRawValue()).toEqual({
      userId: null,
      action: '',
      from: '',
      to: '',
    });

    expect(service.getAuditLogs).toHaveBeenLastCalledWith({
      page: 1,
      pageSize: 20,
    });
  });

  it('should render an empty state', () => {
    service.getAuditLogs.mockReturnValue(of({
      ...result,
      items: [],
      totalCount: 0,
      totalPages: 0,
    }));

    component.clearFilters();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('No audit logs found');
  });

  it('should display system-generated refund logs', () => {
    service.getAuditLogs.mockReturnValue(of({
      ...result,
      items: [{
        ...log,
        userId: null,
        userEmail: null,
        action: 'PledgeRefunded',
        entityType: 'Pledge',
      }],
    }));

    component.clearFilters();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('System');
    expect(fixture.nativeElement.textContent).toContain('Pledge Refunded');
  });

  it('should display details as text instead of HTML', () => {
    service.getAuditLogs.mockReturnValue(of({
      ...result,
      items: [{ ...log, details: '<img src=x onerror=alert(1)>' }],
    }));

    component.clearFilters();
    fixture.detectChanges();

    const cell = fixture.nativeElement.querySelector('.audit-details');

    expect(cell.textContent).toContain('<img src=x onerror=alert(1)>');
    expect(cell.querySelector('img')).toBeNull();
  });

  it('should show API errors and allow retry', () => {
    service.getAuditLogs.mockReturnValue(throwError(() =>
      new HttpErrorResponse({
        status: 500,
        error: { detail: 'Audit logs unavailable' },
      }),
    ));

    component.clearFilters();
    fixture.detectChanges();

    expect(component.error()).toBe('Audit logs unavailable');
    expect(component.loading()).toBe(false);
    expect(component.form.enabled).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('Audit logs unavailable');

    service.getAuditLogs.mockReturnValue(of(result));
    component.retry();

    expect(component.error()).toBe('');
    expect(component.logs()).toEqual([log]);
  });

  it('should handle network errors', () => {
    service.getAuditLogs.mockReturnValue(throwError(() =>
      new HttpErrorResponse({ status: 0 }),
    ));

    component.clearFilters();

    expect(component.error()).toBe('Unable to connect to the server.');
  });

  it('should prevent concurrent requests while loading', () => {
    const pending = new Subject<PagedResult<AuditLogResponse>>();
    service.getAuditLogs.mockReturnValue(pending);

    component.applyFilters();

    expect(component.loading()).toBe(true);
    expect(component.form.disabled).toBe(true);

    component.applyFilters();
    component.clearFilters();
    component.changePage(2);
    component.retry();

    expect(service.getAuditLogs).toHaveBeenCalledTimes(2);

    pending.next(result);
    pending.complete();

    expect(component.loading()).toBe(false);
    expect(component.form.enabled).toBe(true);
  });

  it('should unsubscribe from pending requests on destroy', () => {
    const pending = new Subject<PagedResult<AuditLogResponse>>();
    service.getAuditLogs.mockReturnValue(pending);

    component.applyFilters();

    expect(pending.observed).toBe(true);

    fixture.destroy();

    expect(pending.observed).toBe(false);
  });

  it('should indicate unapplied filter changes until applied', () => {
    const select = fixture.nativeElement.querySelector('#audit-action');
    select.value = 'CategoryCreated';
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    expect(component.form.dirty).toBe(true);
    expect(fixture.nativeElement.textContent).toContain(
      'You have unapplied filter changes',
    );
    expect(service.getAuditLogs).toHaveBeenCalledTimes(1);

    component.applyFilters();
    fixture.detectChanges();

    expect(component.form.pristine).toBe(true);
    expect(fixture.nativeElement.textContent).not.toContain(
      'You have unapplied filter changes',
    );
    expect(service.getAuditLogs).toHaveBeenLastCalledWith(
      expect.objectContaining({ action: 'CategoryCreated' }),
    );
  });

  it('should remove the unapplied filter warning when clearing filters', () => {
    component.form.controls.action.setValue('CategoryDeleted');
    component.form.controls.action.markAsDirty();

    expect(component.form.dirty).toBe(true);

    component.clearFilters();
    fixture.detectChanges();

    expect(component.form.pristine).toBe(true);
    expect(fixture.nativeElement.textContent).not.toContain(
      'You have unapplied filter changes',
    );
  });

  it('should preserve unapplied filter changes during pagination', () => {
    component.form.controls.action.setValue('CategoryCreated');
    component.applyFilters();

    component.form.controls.action.setValue('CategoryDeleted');
    component.form.controls.action.markAsDirty();

    service.getAuditLogs.mockReturnValue(of({ ...result, page: 2 }));
    component.changePage(2);
    fixture.detectChanges();

    expect(component.form.dirty).toBe(true);
    expect(fixture.nativeElement.textContent).toContain(
      'You have unapplied filter changes',
    );
    expect(service.getAuditLogs).toHaveBeenLastCalledWith(
      expect.objectContaining({
        action: 'CategoryCreated',
        page: 2,
      }),
    );
  });

  it('should support seconds in date filters', () => {
    const from = fixture.nativeElement.querySelector('#audit-from');
    const to = fixture.nativeElement.querySelector('#audit-to');

    expect(from.getAttribute('step')).toBe('1');
    expect(to.getAttribute('step')).toBe('1');

    component.form.patchValue({
      from: '2026-12-18T08:00:15',
      to: '2026-12-18T10:30:59',
    });

    component.applyFilters();

    expect(service.getAuditLogs).toHaveBeenLastCalledWith(
      expect.objectContaining({
        from: new Date('2026-12-18T08:00:15').toISOString(),
        to: new Date('2026-12-18T10:30:59').toISOString(),
      }),
    );
  });

  it.each([
    [403, 'Access denied. You do not have permission to view audit logs.'],
    [401, 'Your session has expired. Please sign in again.'],
  ])('should hide retry for HTTP %s', (status, message) => {
    service.getAuditLogs.mockReturnValue(throwError(() =>
      new HttpErrorResponse({ status }),
    ));

    component.clearFilters();
    fixture.detectChanges();

    expect(component.error()).toBe(message);
    expect(component.canRetry()).toBe(false);
    expect(fixture.nativeElement.textContent).toContain(message);
    expect(
      fixture.nativeElement.querySelector('app-state-message button'),
    ).toBeNull();

    component.retry();

    expect(service.getAuditLogs).toHaveBeenCalledTimes(2);
  });

  it('should display readable action labels and preserve API values', () => {
    const option = fixture.nativeElement.querySelector(
      '#audit-action option[value="UserRoleChanged"]',
    );

    expect(option.textContent).toContain('User Role Changed');
    expect(component.actionLabel('PledgeRefunded')).toBe('Pledge Refunded');
    expect(component.actionLabel('UnknownAction')).toBe('UnknownAction');
  });

});
