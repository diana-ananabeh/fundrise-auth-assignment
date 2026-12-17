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
});