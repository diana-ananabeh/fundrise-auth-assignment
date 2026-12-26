import {
  ComponentFixture,
  TestBed,
} from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { of, Subject, throwError } from 'rxjs';
import { vi } from 'vitest';

import { AuthService } from '../../../../core/auth/auth.service';
import { LanguageService } from '../../../../core/i18n/language.service';
import { ToastService } from '../../../../core/toast/toast.service';

import type { AdminUserResponse } from '../../../../core/models/admin.models';
import type { PagedResult } from '../../../../core/models/paged-result';

import { AdminUsersService } from '../../services/admin-users.service';
import { UsersComponent } from './users.component';

describe('UsersComponent', () => {
  let fixture: ComponentFixture<UsersComponent>;
  let component: UsersComponent;

  let savedLanguage: string | null;
  let originalLang: string;
  let originalDir: string;

  const admin: AdminUserResponse = {
    id: 1,
    fullName: 'FundRise Admin',
    email: 'admin@fundrise.local',
    phoneNumber: '0790000000',
    photoUrl: null,
    role: 'Admin',
    isActive: true,
    ownerRoleGrantedAt: null,
    createdAt: '2026-11-30T10:00:00Z',
  };

  const backer: AdminUserResponse = {
    ...admin,
    id: 2,
    fullName: 'Test Backer',
    email: 'backer@fundrise.local',
    role: 'Backer',
    isActive: false,
  };

  const owner: AdminUserResponse = {
    ...admin,
    id: 3,
    fullName: 'Test Campaign Owner',
    email: 'owner@fundrise.local',
    role: 'CampaignOwner',
  };

  const service = {
    getUsers: vi.fn(),
    assignRole: vi.fn(),
    deactivateUser: vi.fn(),
  };

  const auth = {
    session: vi.fn(),
    role: vi.fn(),
  };

  const toast = {
    showSuccess: vi.fn(),
    showError: vi.fn(),
  };

  const originalShowModal = Object.getOwnPropertyDescriptor(
    HTMLDialogElement.prototype,
    'showModal',
  );

  const originalClose = Object.getOwnPropertyDescriptor(
    HTMLDialogElement.prototype,
    'close',
  );

  function result(
    items: AdminUserResponse[],
  ): PagedResult<AdminUserResponse> {
    return {
      items,
      totalCount: items.length,
      page: 1,
      pageSize: 10,
      totalPages: items.length > 0 ? 1 : 0,
    };
  }

  function create(): void {
    TestBed.inject(LanguageService).lang.set('en');

    fixture = TestBed.createComponent(UsersComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  beforeEach(async () => {
    vi.resetAllMocks();

    savedLanguage = localStorage.getItem('fundrise_lang');
    originalLang = document.documentElement.lang;
    originalDir = document.documentElement.dir;

    localStorage.setItem('fundrise_lang', 'en');

    auth.session.mockReturnValue({
      id: 1,
      role: 'Admin',
    });

    auth.role.mockReturnValue('Admin');

    Object.defineProperty(
      HTMLDialogElement.prototype,
      'showModal',
      {
        configurable: true,
        writable: true,
        value: function (this: HTMLDialogElement): void {
          this.setAttribute('open', '');
        },
      },
    );

    Object.defineProperty(
      HTMLDialogElement.prototype,
      'close',
      {
        configurable: true,
        writable: true,
        value: function (this: HTMLDialogElement): void {
          this.removeAttribute('open');
        },
      },
    );

    service.getUsers.mockReturnValue(
      of(result([admin, backer, owner])),
    );

    await TestBed.configureTestingModule({
      imports: [UsersComponent],
      providers: [
        {
          provide: AdminUsersService,
          useValue: service,
        },
        {
          provide: AuthService,
          useValue: auth,
        },
        {
          provide: ToastService,
          useValue: toast,
        },
      ],
    }).compileComponents();
  });

  afterEach(() => {
    fixture?.destroy();

    // Destroy language effects before restoring browser state.
    TestBed.resetTestingModule();

    if (savedLanguage === null) {
      localStorage.removeItem('fundrise_lang');
    } else {
      localStorage.setItem('fundrise_lang', savedLanguage);
    }

    document.documentElement.lang = originalLang;
    document.documentElement.dir = originalDir;

    if (originalShowModal) {
      Object.defineProperty(
        HTMLDialogElement.prototype,
        'showModal',
        originalShowModal,
      );
    } else {
      Reflect.deleteProperty(
        HTMLDialogElement.prototype,
        'showModal',
      );
    }

    if (originalClose) {
      Object.defineProperty(
        HTMLDialogElement.prototype,
        'close',
        originalClose,
      );
    } else {
      Reflect.deleteProperty(
        HTMLDialogElement.prototype,
        'close',
      );
    }

    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  // User list and UI states

  it('should load users with default pagination', () => {
    create();

    expect(service.getUsers).toHaveBeenCalledWith('', 1, 10);
    expect(component.rows()).toHaveLength(3);
    expect(component.totalCount()).toBe(3);
    expect(component.loading()).toBe(false);
  });

  it('should display user information in the table', () => {
    create();

    const content = fixture.nativeElement.textContent;

    expect(content).toContain(admin.fullName);
    expect(content).toContain(admin.email);
    expect(content).toContain(admin.phoneNumber);
    expect(content).toContain(backer.fullName);

    expect(
      fixture.nativeElement.querySelectorAll('tbody tr').length,
    ).toBe(3);
  });

  it('should display role and account status badges', () => {
    create();

    const element = fixture.nativeElement;

    expect(
      element.querySelector('.role-admin').textContent,
    ).toContain('Admin');

    expect(
      element.querySelector('.role-backer').textContent,
    ).toContain('Backer');

    expect(
      element.querySelector('.role-owner').textContent,
    ).toContain('Campaign Owner');

    expect(
      element.querySelector('.bg-success').textContent,
    ).toContain('Active');

    expect(
      element.querySelector('.bg-danger').textContent,
    ).toContain('Inactive');
  });

  it('should display the loading state', () => {
    service.getUsers.mockReturnValue(
      new Subject<PagedResult<AdminUserResponse>>(),
    );

    create();

    expect(component.loading()).toBe(true);
    expect(fixture.nativeElement.textContent).toContain(
      'Loading users',
    );
    expect(
      fixture.nativeElement.querySelector('table'),
    ).toBeNull();
  });

  it('should display the empty state', () => {
    service.getUsers.mockReturnValue(of(result([])));

    create();

    expect(component.rows()).toEqual([]);
    expect(component.totalCount()).toBe(0);
    expect(component.loading()).toBe(false);
    expect(fixture.nativeElement.textContent).toContain(
      'No users found',
    );
  });

  it('should display API errors and allow retry', () => {
    service.getUsers.mockReturnValueOnce(
      throwError(
        () => new HttpErrorResponse({ status: 0 }),
      ),
    );

    create();

    expect(component.loading()).toBe(false);
    expect(component.error()).toContain('Unable to connect');
    expect(fixture.nativeElement.textContent).toContain(
      'Unable to load users',
    );

    component.reload();
    fixture.detectChanges();

    expect(component.error()).toBeNull();
    expect(component.rows()).toHaveLength(3);
    expect(service.getUsers).toHaveBeenCalledTimes(2);
  });

  // Pagination

  it('should request the selected server-side page', () => {
    service.getUsers.mockReturnValueOnce(
      of({
        ...result([admin, backer]),
        totalCount: 11,
        totalPages: 2,
      }),
    );

    create();

    service.getUsers.mockReturnValue(
      of({
        ...result([owner]),
        page: 2,
        totalCount: 11,
        totalPages: 2,
      }),
    );

    component.changePage(2);

    expect(service.getUsers).toHaveBeenLastCalledWith(
      '',
      2,
      10,
    );
    expect(component.page()).toBe(2);
    expect(component.rows()).toEqual([owner]);
    expect(component.firstItem()).toBe(11);
    expect(component.lastItem()).toBe(11);
  });

  it('should ignore invalid and unchanged pages', () => {
    create();

    component.changePage(0);
    component.changePage(-1);
    component.changePage(1);
    component.changePage(2);
    component.changePage(1.5);

    expect(service.getUsers).toHaveBeenCalledTimes(1);
  });

  it('should change page size and reset to page one', () => {
    service.getUsers.mockReturnValueOnce(
      of({
        ...result([admin]),
        page: 2,
        totalCount: 11,
        totalPages: 2,
      }),
    );

    create();

    service.getUsers.mockReturnValue(
      of({
        ...result([admin, backer, owner]),
        pageSize: 20,
      }),
    );

    component.changePageSize('20');

    expect(component.page()).toBe(1);
    expect(component.pageSize()).toBe(20);
    expect(service.getUsers).toHaveBeenLastCalledWith(
      '',
      1,
      20,
    );
  });

  it('should preserve the loaded range while a new page size is pending', () => {
    service.getUsers.mockReturnValueOnce(
      of({
        ...result([owner]),
        page: 2,
        totalCount: 11,
        totalPages: 2,
      }),
    );

    create();

    const pending =
      new Subject<PagedResult<AdminUserResponse>>();

    service.getUsers.mockReturnValueOnce(pending);

    component.changePageSize('20');

    expect(service.getUsers).toHaveBeenLastCalledWith(
      '',
      1,
      20,
    );
    expect(component.requestedPageSize()).toBe(20);
    expect(component.pageSize()).toBe(10);
    expect(component.page()).toBe(2);
    expect(component.rows()).toEqual([owner]);
    expect(component.firstItem()).toBe(11);
    expect(component.lastItem()).toBe(11);

    pending.next({
      ...result([admin, backer, owner]),
      pageSize: 20,
    });
    pending.complete();

    expect(component.page()).toBe(1);
    expect(component.pageSize()).toBe(20);
    expect(component.requestedPageSize()).toBe(20);
    expect(component.firstItem()).toBe(1);
    expect(component.lastItem()).toBe(3);
  });

  it('should ignore unsupported and unchanged page sizes', () => {
    create();

    component.changePageSize('10');
    component.changePageSize('0');
    component.changePageSize('100');
    component.changePageSize('invalid');

    expect(service.getUsers).toHaveBeenCalledTimes(1);
    expect(component.pageSize()).toBe(10);
  });

  it('should reload the last valid page when the requested page no longer exists', () => {
    service.getUsers.mockReturnValueOnce(
      of({
        ...result([admin]),
        totalCount: 11,
        totalPages: 2,
      }),
    );

    create();

    service.getUsers
      .mockReturnValueOnce(
        of({
          ...result([]),
          page: 2,
          totalCount: 1,
          totalPages: 1,
        }),
      )
      .mockReturnValueOnce(of(result([admin])));

    component.changePage(2);

    expect(component.page()).toBe(1);
    expect(component.rows()).toEqual([admin]);
    expect(service.getUsers).toHaveBeenLastCalledWith(
      '',
      1,
      10,
    );
  });

  it('should recover the last valid page even when a confirmation dialog is locked', () => {
    service.getUsers.mockReturnValueOnce(
      of({
        ...result([owner]),
        totalCount: 11,
        totalPages: 2,
      }),
    );

    create();

    const pending =
      new Subject<PagedResult<AdminUserResponse>>();

    service.getUsers
      .mockReturnValueOnce(pending)
      .mockReturnValueOnce(of(result([owner])));

    component.changePage(2);

    // Simulate a lock appearing during an in-flight load.
    component.selected.set({
      type: 'deactivate',
      user: owner,
    });

    expect(component.loading()).toBe(true);
    expect(component.actionLocked()).toBe(true);

    component.reload();

    expect(service.getUsers).toHaveBeenCalledTimes(2);

    component.confirmAction();

    expect(service.deactivateUser).not.toHaveBeenCalled();

    pending.next({
      ...result([]),
      page: 2,
      totalCount: 1,
      totalPages: 1,
    });
    pending.complete();

    expect(service.getUsers).toHaveBeenCalledTimes(3);
    expect(service.getUsers).toHaveBeenLastCalledWith(
      '',
      1,
      10,
    );
    expect(component.page()).toBe(1);
    expect(component.rows()).toEqual([owner]);
    expect(component.loading()).toBe(false);
    expect(component.selected()).not.toBeNull();

    component.closeDialog();

    expect(component.actionLocked()).toBe(false);
  });

  // Server-side search

  it('should debounce search requests by 300 milliseconds', () => {
    create();
    vi.useFakeTimers();

    component.onSearchChange('B');
    component.onSearchChange('Ba');
    component.onSearchChange('Backer');

    vi.advanceTimersByTime(299);

    expect(service.getUsers).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(1);

    expect(service.getUsers).toHaveBeenCalledTimes(2);
    expect(service.getUsers).toHaveBeenLastCalledWith(
      'Backer',
      1,
      10,
    );
  });

  it('should keep the displayed page consistent with its rows until the search result arrives', () => {
    service.getUsers.mockReturnValueOnce(
      of({
        ...result([owner]),
        page: 2,
        totalCount: 11,
        totalPages: 2,
      }),
    );

    create();
    vi.useFakeTimers();

    const pending =
      new Subject<PagedResult<AdminUserResponse>>();

    service.getUsers.mockReturnValueOnce(pending);

    component.onSearchChange('Backer');

    expect(component.page()).toBe(2);
    expect(component.rows()).toEqual([owner]);
    expect(component.firstItem()).toBe(11);
    expect(component.lastItem()).toBe(11);

    vi.advanceTimersByTime(299);

    expect(service.getUsers).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(1);

    expect(service.getUsers).toHaveBeenLastCalledWith(
      'Backer',
      1,
      10,
    );
    expect(component.loading()).toBe(true);
    expect(component.page()).toBe(2);
    expect(component.firstItem()).toBe(11);
    expect(component.lastItem()).toBe(11);

    pending.next(result([backer]));
    pending.complete();

    expect(component.loading()).toBe(false);
    expect(component.page()).toBe(1);
    expect(component.rows()).toEqual([backer]);
    expect(component.firstItem()).toBe(1);
    expect(component.lastItem()).toBe(1);
  });

  it('should retry a failed search on page one without changing the previous result metadata', () => {
    service.getUsers.mockReturnValueOnce(
      of({
        ...result([owner]),
        page: 2,
        totalCount: 11,
        totalPages: 2,
      }),
    );

    create();
    vi.useFakeTimers();

    service.getUsers.mockReturnValueOnce(
      throwError(
        () => new HttpErrorResponse({ status: 0 }),
      ),
    );

    component.onSearchChange('Backer');
    vi.advanceTimersByTime(300);

    expect(component.error()).not.toBeNull();
    expect(component.page()).toBe(2);
    expect(component.rows()).toEqual([owner]);
    expect(component.firstItem()).toBe(11);

    service.getUsers.mockReturnValueOnce(
      of(result([backer])),
    );

    component.reload();

    expect(service.getUsers).toHaveBeenLastCalledWith(
      'Backer',
      1,
      10,
    );
    expect(component.error()).toBeNull();
    expect(component.page()).toBe(1);
    expect(component.rows()).toEqual([backer]);
  });

  it('should trim search values and ignore equivalent searches', () => {
    create();
    vi.useFakeTimers();

    component.onSearchChange('  Backer  ');
    vi.advanceTimersByTime(300);

    expect(service.getUsers).toHaveBeenLastCalledWith(
      'Backer',
      1,
      10,
    );

    component.onSearchChange('Backer');
    vi.advanceTimersByTime(300);

    expect(service.getUsers).toHaveBeenCalledTimes(2);
  });

  it('should clear search and reload all users', () => {
    create();
    vi.useFakeTimers();

    service.getUsers.mockReturnValueOnce(
      of(result([backer])),
    );

    component.onSearchChange('Backer');
    vi.advanceTimersByTime(300);

    expect(component.rows()).toEqual([backer]);

    service.getUsers.mockReturnValue(
      of(result([admin, backer, owner])),
    );

    component.clearSearch();
    vi.advanceTimersByTime(300);

    expect(component.search()).toBe('');
    expect(component.page()).toBe(1);
    expect(component.rows()).toHaveLength(3);
    expect(service.getUsers).toHaveBeenLastCalledWith(
      '',
      1,
      10,
    );
  });

  it('should display an empty search result and keep search controls available', () => {
    create();
    vi.useFakeTimers();

    service.getUsers.mockReturnValue(of(result([])));

    component.onSearchChange('xyz123');
    vi.advanceTimersByTime(300);
    fixture.detectChanges();

    expect(component.rows()).toEqual([]);
    expect(component.totalCount()).toBe(0);
    expect(fixture.nativeElement.textContent).toContain(
      'No users match your search.',
    );
    expect(
      fixture.nativeElement.querySelector('#user-search'),
    ).not.toBeNull();
    expect(
      fixture.nativeElement.querySelector('#page-size'),
    ).not.toBeNull();
  });

  it('should ignore stale responses when a new search begins', () => {
    const pending =
      new Subject<PagedResult<AdminUserResponse>>();

    service.getUsers.mockReturnValueOnce(pending);

    create();
    vi.useFakeTimers();

    service.getUsers.mockReturnValue(
      of(result([backer])),
    );

    component.onSearchChange('Backer');
    pending.next(result([admin]));

    expect(component.rows()).toEqual([]);

    vi.advanceTimersByTime(300);

    expect(component.rows()).toEqual([backer]);

    pending.next(result([owner]));
    pending.complete();

    expect(component.rows()).toEqual([backer]);
  });

  // Account protection and roles

  it('should protect the current Admin account', () => {
    create();

    const adminRow: HTMLTableRowElement =
      fixture.nativeElement.querySelector('tbody tr');

    expect(adminRow.textContent).toContain('Protected');
    expect(adminRow.querySelector('select')).toBeNull();
    expect(adminRow.querySelector('button')).toBeNull();

    component.openRoleChange(admin, 'Backer');

    expect(component.selected()).toBeNull();

    component.openDeactivate(admin);

    expect(component.selected()).toBeNull();
    expect(service.assignRole).not.toHaveBeenCalled();
    expect(service.deactivateUser).not.toHaveBeenCalled();
  });

  it('should initialize role dropdowns with the actual user roles', () => {
    create();

    const backerSelect: HTMLSelectElement =
      fixture.nativeElement.querySelector(
        'select[aria-label="Change role for Test Backer"]',
      );

    const ownerSelect: HTMLSelectElement =
      fixture.nativeElement.querySelector(
        'select[aria-label="Change role for Test Campaign Owner"]',
      );

    expect(backerSelect.value).toBe('Backer');
    expect(ownerSelect.value).toBe('CampaignOwner');
  });

  it('should open role confirmation and allow cancellation without updating the user', () => {
    create();

    const select: HTMLSelectElement =
      fixture.nativeElement.querySelector(
        'select[aria-label="Change role for Test Campaign Owner"]',
      );

    select.value = 'Backer';
    select.dispatchEvent(
      new Event('change', { bubbles: true }),
    );
    fixture.detectChanges();

    expect(component.selected()).toEqual({
      type: 'role',
      user: owner,
      role: 'Backer',
    });
    expect(component.dialogTitle()).toBe('Change user role');
    expect(select.value).toBe('CampaignOwner');
    expect(service.assignRole).not.toHaveBeenCalled();

    const dialog: HTMLDialogElement =
      fixture.nativeElement.querySelector('dialog');

    expect(dialog.open).toBe(true);
    expect(dialog.textContent).toContain(
      "Change Test Campaign Owner's role from Campaign Owner to Backer?",
    );
    expect(dialog.textContent).not.toContain(
      'This grants full admin access.',
    );

    component.closeDialog();
    fixture.detectChanges();

    expect(component.selected()).toBeNull();
    expect(dialog.open).toBe(false);
    expect(component.rows()).toContainEqual(owner);
    expect(service.assignRole).not.toHaveBeenCalled();
  });

  it('should warn about full admin access before promoting a user and allow cancellation', () => {
    create();

    component.openRoleChange(owner, 'Admin');
    fixture.detectChanges();

    const dialog: HTMLDialogElement =
      fixture.nativeElement.querySelector('dialog');

    expect(dialog.open).toBe(true);
    expect(dialog.textContent).toContain(
      "Change Test Campaign Owner's role from Campaign Owner to Admin?",
    );
    expect(dialog.textContent).toContain(
      'This grants full admin access.',
    );

    const cancelButton = Array.from(
      dialog.querySelectorAll('button'),
    ).find(
      (button) => button.textContent?.trim() === 'Cancel',
    );

    expect(cancelButton).toBeDefined();
    expect(service.assignRole).not.toHaveBeenCalled();

    cancelButton!.click();
    fixture.detectChanges();

    expect(component.selected()).toBeNull();
    expect(dialog.open).toBe(false);
    expect(component.rows()).toContainEqual(owner);
    expect(service.assignRole).not.toHaveBeenCalled();
  });

  it('should update the user role immediately after confirmation', () => {
    const updatedUser: AdminUserResponse = {
      ...owner,
      role: 'Backer',
    };

    service.assignRole.mockReturnValue(of(updatedUser));

    create();

    component.openRoleChange(owner, 'Backer');
    component.confirmAction();
    fixture.detectChanges();

    expect(service.assignRole).toHaveBeenCalledWith(
      owner.id,
      'Backer',
    );
    expect(component.rows()).toContainEqual(updatedUser);
    expect(component.selected()).toBeNull();
    expect(component.busyId()).toBeNull();

    const select: HTMLSelectElement =
      fixture.nativeElement.querySelector(
        'select[aria-label="Change role for Test Campaign Owner"]',
      );

    expect(select.value).toBe('Backer');
    expect(toast.showSuccess).toHaveBeenCalledWith(
      expect.stringContaining('Role updated successfully'),
    );
  });

  it('should allow role assignment for inactive users', () => {
    const updatedUser: AdminUserResponse = {
      ...backer,
      role: 'CampaignOwner',
    };

    service.assignRole.mockReturnValue(of(updatedUser));

    create();

    component.openRoleChange(backer, 'CampaignOwner');
    component.confirmAction();

    expect(service.assignRole).toHaveBeenCalledWith(
      backer.id,
      'CampaignOwner',
    );
    expect(component.rows()).toContainEqual(updatedUser);
    expect(
      component.rows().find(
        (row) => row.id === backer.id,
      )?.isActive,
    ).toBe(false);
  });

  // Account deactivation

  it('should open deactivation confirmation and allow cancellation', () => {
    create();

    component.openDeactivate(owner);
    fixture.detectChanges();

    expect(component.selected()).toEqual({
      type: 'deactivate',
      user: owner,
    });
    expect(component.dialogTitle()).toBe('Deactivate account');
    expect(component.dialogMessage()).toContain(owner.fullName);

    const dialog: HTMLDialogElement =
      fixture.nativeElement.querySelector('dialog');

    expect(dialog.open).toBe(true);
    expect(dialog.textContent).toContain(
      'The user will no longer be able to sign in while the account is inactive.',
    );
    expect(dialog.textContent).toContain(
      'This action cannot be undone from this page.',
    );
    expect(
      Array.from(dialog.querySelectorAll('button')).map(
        (button) => button.textContent?.trim(),
      ),
    ).toContain('Cancel');
    expect(service.deactivateUser).not.toHaveBeenCalled();

    component.closeDialog();
    fixture.detectChanges();

    expect(component.selected()).toBeNull();
    expect(dialog.open).toBe(false);
    expect(component.rows()).toContainEqual(owner);
    expect(service.deactivateUser).not.toHaveBeenCalled();
  });

  it('should deactivate a user and update the account status immediately', () => {
    const updatedUser: AdminUserResponse = {
      ...owner,
      isActive: false,
    };

    service.deactivateUser.mockReturnValue(of(updatedUser));

    create();

    component.openDeactivate(owner);
    component.confirmAction();
    fixture.detectChanges();

    expect(service.deactivateUser).toHaveBeenCalledWith(
      owner.id,
    );
    expect(component.rows()).toContainEqual(updatedUser);
    expect(component.selected()).toBeNull();
    expect(component.busyId()).toBeNull();
    expect(
      fixture.nativeElement.querySelector(
        'button[aria-label="Deactivate Test Campaign Owner"]',
      ),
    ).toBeNull();
    expect(fixture.nativeElement.textContent).toContain(
      'Already inactive',
    );
    expect(toast.showSuccess).toHaveBeenCalledWith(
      expect.stringContaining('deactivated successfully'),
    );
  });

  it('should prevent deactivation of an already inactive account', () => {
    create();

    component.openDeactivate(backer);

    expect(component.selected()).toBeNull();
    expect(service.deactivateUser).not.toHaveBeenCalled();
    expect(
      fixture.nativeElement.querySelector(
        'button[aria-label="Deactivate Test Backer"]',
      ),
    ).toBeNull();
  });

  // Validation and error handling

  it('should reject invalid actions and unavailable users', () => {
    create();

    component.openRoleChange(owner, 'CampaignOwner');
    expect(component.selected()).toBeNull();

    component.openRoleChange(owner, 'InvalidRole');
    expect(component.selected()).toBeNull();

    component.openDeactivate({
      ...owner,
      id: 999,
    });
    expect(component.selected()).toBeNull();

    auth.role.mockReturnValue('Backer');

    component.openRoleChange(owner, 'Admin');
    component.openDeactivate(owner);

    expect(component.selected()).toBeNull();
    expect(service.assignRole).not.toHaveBeenCalled();
    expect(service.deactivateUser).not.toHaveBeenCalled();
  });

  it('should prevent duplicate submissions while a request is in progress', () => {
    const pending = new Subject<AdminUserResponse>();

    service.deactivateUser.mockReturnValue(pending);

    create();

    component.openDeactivate(owner);
    component.confirmAction();

    expect(component.busyId()).toBe(owner.id);
    expect(component.actionLocked()).toBe(true);

    component.confirmAction();
    component.closeDialog();
    component.onSearchChange('Backer');
    component.changePageSize('20');

    expect(service.deactivateUser).toHaveBeenCalledTimes(1);
    expect(component.selected()).not.toBeNull();
    expect(component.search()).toBe('');
    expect(component.pageSize()).toBe(10);

    pending.next({
      ...owner,
      isActive: false,
    });
    pending.complete();

    expect(component.busyId()).toBeNull();
    expect(component.selected()).toBeNull();
    expect(component.actionLocked()).toBe(false);
  });

  it('should keep search focusable but read-only during confirmation and submission', () => {
    const pending = new Subject<AdminUserResponse>();

    service.deactivateUser.mockReturnValue(pending);

    create();

    const searchInput: HTMLInputElement =
      fixture.nativeElement.querySelector('#user-search');

    expect(searchInput.disabled).toBe(false);
    expect(searchInput.readOnly).toBe(false);

    component.openDeactivate(owner);
    fixture.detectChanges();

    expect(searchInput.disabled).toBe(false);
    expect(searchInput.readOnly).toBe(true);

    component.onSearchChange('Backer');

    expect(component.search()).toBe('');
    expect(service.getUsers).toHaveBeenCalledTimes(1);

    component.confirmAction();
    fixture.detectChanges();

    expect(component.busyId()).toBe(owner.id);
    expect(searchInput.disabled).toBe(false);
    expect(searchInput.readOnly).toBe(true);

    pending.next({
      ...owner,
      isActive: false,
    });
    pending.complete();
    fixture.detectChanges();

    expect(component.actionLocked()).toBe(false);
    expect(searchInput.disabled).toBe(false);
    expect(searchInput.readOnly).toBe(false);

    searchInput.value = 'Backer';
    searchInput.dispatchEvent(
      new Event('input', { bubbles: true }),
    );

    expect(component.search()).toBe('Backer');
  });

  it('should display role assignment errors and refresh after closing', () => {
    service.assignRole.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 400,
            error: {
              detail: 'Role assignment failed.',
            },
          }),
      ),
    );

    create();

    component.openRoleChange(owner, 'Backer');
    component.confirmAction();
    fixture.detectChanges();

    expect(component.actionError()).toContain(
      'Role assignment failed.',
    );
    expect(component.rows()).toContainEqual(owner);
    expect(component.selected()).not.toBeNull();
    expect(component.busyId()).toBeNull();
    expect(
      fixture.nativeElement.querySelector(
        'dialog [role="alert"]',
      )?.textContent,
    ).toContain('Role assignment failed.');
    expect(toast.showSuccess).not.toHaveBeenCalled();

    component.confirmAction();

    expect(service.assignRole).toHaveBeenCalledTimes(1);

    component.closeDialog();

    expect(component.selected()).toBeNull();
    expect(component.actionError()).toBeNull();
    expect(service.getUsers).toHaveBeenCalledTimes(2);
  });

  it('should handle account deactivation API errors without changing the user', () => {
    service.deactivateUser.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 403,
            error: {
              detail: 'Admin access is no longer available.',
            },
          }),
      ),
    );

    create();

    component.openDeactivate(owner);
    component.confirmAction();

    expect(component.actionError()).toContain(
      'Admin access is no longer available.',
    );
    expect(component.rows()).toContainEqual(owner);
    expect(component.selected()).not.toBeNull();
    expect(component.busyId()).toBeNull();
    expect(toast.showSuccess).not.toHaveBeenCalled();
  });

  it('should not report success when the API response does not confirm the operation', () => {
    service.deactivateUser.mockReturnValue(of(owner));

    create();

    component.openDeactivate(owner);
    component.confirmAction();

    expect(component.actionError()).toContain(
      'could not be confirmed',
    );
    expect(component.rows()).toContainEqual(owner);
    expect(component.selected()).not.toBeNull();
    expect(toast.showSuccess).not.toHaveBeenCalled();
  });

  // Arabic localization

  it('should translate user controls and preserve role values', () => {
    create();

    const i18n = TestBed.inject(LanguageService);

    i18n.lang.set('ar');
    fixture.detectChanges();

    const content = fixture.nativeElement.textContent;

    expect(content).toContain('المستخدمون المسجّلون');
    expect(content).toContain('غير نشط');
    expect(content).toContain('محمي');
    expect(content).toContain(owner.fullName);
    expect(content).toContain(owner.email);

    const searchInput: HTMLInputElement =
      fixture.nativeElement.querySelector('#user-search');

    expect(searchInput.placeholder).toBe(
      'ابحث بالاسم أو البريد الإلكتروني',
    );

    const ownerSelect: HTMLSelectElement =
      fixture.nativeElement.querySelector(
        'select[aria-label="تغيير دور Test Campaign Owner"]',
      );

    expect(ownerSelect).not.toBeNull();
    expect(ownerSelect.value).toBe('CampaignOwner');

    expect(
      Array.from(ownerSelect.options).map(
        (option) => option.textContent?.trim(),
      ),
    ).toEqual(['مسؤول', 'صاحب حملة', 'داعم']);

    expect(service.getUsers).toHaveBeenCalledTimes(1);
    expect(service.assignRole).not.toHaveBeenCalled();
    expect(service.deactivateUser).not.toHaveBeenCalled();

    i18n.lang.set('en');
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain(
      'Registered users',
    );
    expect(searchInput.placeholder).toBe(
      'Search by name or email',
    );
    expect(ownerSelect.value).toBe('CampaignOwner');
  });

  it('should translate an open role dialog without submitting the action', () => {
    create();

    component.openRoleChange(owner, 'Admin');
    fixture.detectChanges();

    expect(component.dialogTitle()).toBe('Change user role');

    const i18n = TestBed.inject(LanguageService);

    i18n.lang.set('ar');
    fixture.detectChanges();

    expect(component.dialogTitle()).toBe('تغيير دور المستخدم');
    expect(component.dialogMessage()).toContain(owner.fullName);
    expect(component.dialogMessage()).toContain(
      'يمنح هذا التغيير صلاحيات المسؤول الكاملة.',
    );
    expect(component.dialogConfirmText()).toBe('تغيير الدور');

    const dialog: HTMLDialogElement =
      fixture.nativeElement.querySelector('dialog');

    expect(dialog.open).toBe(true);
    expect(dialog.textContent).toContain('إلغاء');
    expect(service.assignRole).not.toHaveBeenCalled();
    expect(service.deactivateUser).not.toHaveBeenCalled();

    component.closeDialog();
    fixture.detectChanges();

    expect(component.selected()).toBeNull();
    expect(dialog.open).toBe(false);
  });
});