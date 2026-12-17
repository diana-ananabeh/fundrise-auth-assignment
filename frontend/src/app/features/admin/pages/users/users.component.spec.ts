import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { of, Subject, throwError } from 'rxjs';
import { vi } from 'vitest';
import type { AdminUserResponse } from '../../../../core/models/admin.models';
import type { PagedResult } from '../../../../core/models/paged-result';
import { AdminUsersService } from '../../services/admin-users.service';
import { UsersComponent } from './users.component';

describe('UsersComponent', () => {
  let fixture: ComponentFixture<UsersComponent>;
  let component: UsersComponent;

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

  function result(
    items: AdminUserResponse[]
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
    fixture = TestBed.createComponent(UsersComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  beforeEach(async () => {
    vi.resetAllMocks();

    service.getUsers.mockReturnValue(
      of(result([admin, backer, owner]))
    );

    await TestBed.configureTestingModule({
      imports: [UsersComponent],
      providers: [
        {
          provide: AdminUsersService,
          useValue: service,
        },
      ],
    }).compileComponents();
  });

  afterEach(() => {
  fixture?.destroy();
  vi.useRealTimers();
  vi.restoreAllMocks();
});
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
      fixture.nativeElement.querySelectorAll('tbody tr').length
    ).toBe(3);
  });

  it('should display role and account status badges', () => {
    create();

    const element = fixture.nativeElement;

    expect(
      element.querySelector('.role-admin').textContent
    ).toContain('Admin');

    expect(
      element.querySelector('.role-backer').textContent
    ).toContain('Backer');

    expect(
      element.querySelector('.role-owner').textContent
    ).toContain('Campaign Owner');

    expect(
      element.querySelector('.bg-success').textContent
    ).toContain('Active');

    expect(
      element.querySelector('.bg-danger').textContent
    ).toContain('Inactive');
  });

  it('should display the loading state', () => {
    service.getUsers.mockReturnValue(
      new Subject<PagedResult<AdminUserResponse>>()
    );

    create();

    expect(component.loading()).toBe(true);
    expect(fixture.nativeElement.textContent)
      .toContain('Loading users');

    expect(
      fixture.nativeElement.querySelector('table')
    ).toBeNull();
  });

  it('should display the empty state', () => {
    service.getUsers.mockReturnValue(of(result([])));

    create();

    expect(component.rows()).toEqual([]);
    expect(component.totalCount()).toBe(0);
    expect(component.loading()).toBe(false);

    expect(fixture.nativeElement.textContent)
      .toContain('No users found');
  });

  it('should display API errors and allow retry', () => {
    service.getUsers.mockReturnValueOnce(
      throwError(() => new HttpErrorResponse({ status: 0 }))
    );

    create();

    expect(component.loading()).toBe(false);
    expect(component.error()).toContain('Unable to connect');

    expect(fixture.nativeElement.textContent)
      .toContain('Unable to load users');

    component.reload();
    fixture.detectChanges();

    expect(component.error()).toBeNull();
    expect(component.rows()).toHaveLength(3);
    expect(service.getUsers).toHaveBeenCalledTimes(2);
  });
it('should request the selected server-side page', () => {
  service.getUsers.mockReturnValueOnce(
    of({
      ...result([admin, backer]),
      totalCount: 11,
      totalPages: 2,
    })
  );

  create();

  service.getUsers.mockReturnValue(
    of({
      ...result([owner]),
      page: 2,
      totalCount: 11,
      totalPages: 2,
    })
  );

  component.changePage(2);

  expect(service.getUsers)
    .toHaveBeenLastCalledWith('', 2, 10);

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
    })
  );

  create();

  service.getUsers.mockReturnValue(
    of({
      ...result([admin, backer, owner]),
      pageSize: 20,
    })
  );

  component.changePageSize('20');

  expect(component.page()).toBe(1);
  expect(component.pageSize()).toBe(20);

  expect(service.getUsers)
    .toHaveBeenLastCalledWith('', 1, 20);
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
    })
  );

  create();

  service.getUsers
    .mockReturnValueOnce(
      of({
        ...result([]),
        page: 2,
        totalCount: 1,
        totalPages: 1,
      })
    )
    .mockReturnValueOnce(of(result([admin])));

  component.changePage(2);

  expect(component.page()).toBe(1);
  expect(component.rows()).toEqual([admin]);

  expect(service.getUsers)
    .toHaveBeenLastCalledWith('', 1, 10);
});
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

  expect(service.getUsers)
    .toHaveBeenLastCalledWith('Backer', 1, 10);
});

it('should reset pagination when the search changes', () => {
  service.getUsers.mockReturnValueOnce(
    of({
      ...result([admin]),
      page: 2,
      totalCount: 11,
      totalPages: 2,
    })
  );

  create();
  vi.useFakeTimers();

  component.onSearchChange('Backer');

  expect(component.page()).toBe(1);

  vi.advanceTimersByTime(300);

  expect(service.getUsers)
    .toHaveBeenLastCalledWith('Backer', 1, 10);
});

it('should trim search values and ignore equivalent searches', () => {
  create();
  vi.useFakeTimers();

  component.onSearchChange('  Backer  ');
  vi.advanceTimersByTime(300);

  expect(service.getUsers)
    .toHaveBeenLastCalledWith('Backer', 1, 10);

  component.onSearchChange('Backer');
  vi.advanceTimersByTime(300);

  expect(service.getUsers).toHaveBeenCalledTimes(2);
});

it('should clear search and reload all users', () => {
  create();
  vi.useFakeTimers();

  service.getUsers.mockReturnValueOnce(
    of(result([backer]))
  );

  component.onSearchChange('Backer');
  vi.advanceTimersByTime(300);

  expect(component.rows()).toEqual([backer]);

  service.getUsers.mockReturnValue(
    of(result([admin, backer, owner]))
  );

  component.clearSearch();
  vi.advanceTimersByTime(300);

  expect(component.search()).toBe('');
  expect(component.page()).toBe(1);
  expect(component.rows()).toHaveLength(3);

  expect(service.getUsers)
    .toHaveBeenLastCalledWith('', 1, 10);
});

it('should display an empty search result and keep search controls available', () => {
  create();
  vi.useFakeTimers();

  service.getUsers.mockReturnValue(
    of(result([]))
  );

  component.onSearchChange('xyz123');
  vi.advanceTimersByTime(300);

  fixture.detectChanges();

  expect(component.rows()).toEqual([]);
  expect(component.totalCount()).toBe(0);

  expect(fixture.nativeElement.textContent)
    .toContain('No users match your search.');

  expect(
    fixture.nativeElement.querySelector('#user-search')
  ).not.toBeNull();

  expect(
    fixture.nativeElement.querySelector('#page-size')
  ).not.toBeNull();
});

it('should ignore stale responses when a new search begins', () => {
  const pending =
    new Subject<PagedResult<AdminUserResponse>>();

  service.getUsers.mockReturnValueOnce(pending);

  create();
  vi.useFakeTimers();

  service.getUsers.mockReturnValue(
    of(result([backer]))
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
});