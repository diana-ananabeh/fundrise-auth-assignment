import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { environment } from '../../../../environments/environment';
import { SKIP_ERROR_TOAST } from '../../../core/http/context-tokens';
import type { AdminUserResponse } from '../../../core/models/admin.models';
import type { PagedResult } from '../../../core/models/paged-result';
import { AdminUsersService } from './admin-users.service';

describe('AdminUsersService', () => {
  let service: AdminUsersService;
  let httpMock: HttpTestingController;

  const apiUrl = `${environment.apiUrl}/admin/users`;

  const mockUser: AdminUserResponse = {
    id: 12,
    fullName: 'Test User',
    email: 'test@fundrise.local',
    phoneNumber: '0791234567',
    photoUrl: null,
    role: 'Backer',
    isActive: true,
    ownerRoleGrantedAt: null,
    createdAt: '2026-12-01T10:00:00Z',
  };

  const mockPage: PagedResult<AdminUserResponse> = {
    items: [mockUser],
    totalCount: 1,
    page: 1,
    pageSize: 10,
    totalPages: 1,
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });

    service = TestBed.inject(AdminUsersService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('should request users with default pagination', () => {
    service.getUsers().subscribe((result) => {
      expect(result).toEqual(mockPage);
    });

    const req = httpMock.expectOne(
      `${apiUrl}?page=1&pageSize=10`
    );

    expect(req.request.method).toBe('GET');
    expect(req.request.params.has('search')).toBe(false);
    expect(req.request.context.get(SKIP_ERROR_TOAST)).toBe(true);

    req.flush(mockPage);
  });

  it('should send custom pagination parameters', () => {
    service.getUsers('', 2, 20).subscribe((result) => {
      expect(result.page).toBe(2);
      expect(result.pageSize).toBe(20);
    });

    const req = httpMock.expectOne(
      `${apiUrl}?page=2&pageSize=20`
    );

    expect(req.request.method).toBe('GET');

    req.flush({
      items: [mockUser],
      totalCount: 21,
      page: 2,
      pageSize: 20,
      totalPages: 2,
    });
  });

  it('should send a trimmed search parameter', () => {
    service.getUsers('  Test User  ').subscribe();

    const req = httpMock.expectOne(
      (request) => request.url === apiUrl
    );

    expect(req.request.method).toBe('GET');
    expect(req.request.params.get('search')).toBe('Test User');
    expect(req.request.params.get('page')).toBe('1');
    expect(req.request.params.get('pageSize')).toBe('10');

    req.flush(mockPage);
  });

  it('should omit whitespace-only search parameters', () => {
    service.getUsers('   ').subscribe();

    const req = httpMock.expectOne(
      `${apiUrl}?page=1&pageSize=10`
    );

    expect(req.request.params.has('search')).toBe(false);

    req.flush(mockPage);
  });

  it('should assign a role and return the updated user', () => {
    const updatedUser: AdminUserResponse = {
      ...mockUser,
      role: 'CampaignOwner',
      ownerRoleGrantedAt: '2026-12-17T10:00:00Z',
    };

    service.assignRole(12, 'CampaignOwner').subscribe((result) => {
      expect(result).toEqual(updatedUser);
      expect(result.role).toBe('CampaignOwner');
    });

    const req = httpMock.expectOne(`${apiUrl}/12/role`);

    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({
      role: 'CampaignOwner',
    });
    expect(req.request.context.get(SKIP_ERROR_TOAST)).toBe(true);

    req.flush(updatedUser);
  });

  it('should deactivate a user and return the updated user', () => {
    const deactivatedUser: AdminUserResponse = {
      ...mockUser,
      isActive: false,
    };

    service.deactivateUser(12).subscribe((result) => {
      expect(result).toEqual(deactivatedUser);
      expect(result.isActive).toBe(false);
    });

    const req = httpMock.expectOne(`${apiUrl}/12/deactivate`);

    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toBeNull();
    expect(req.request.context.get(SKIP_ERROR_TOAST)).toBe(true);

    req.flush(deactivatedUser);
  });

  it('should propagate user retrieval errors', () => {
    let status = 0;

    service.getUsers().subscribe({
      error: (err) => (status = err.status),
    });

    const req = httpMock.expectOne(
      `${apiUrl}?page=1&pageSize=10`
    );

    req.flush(
      { detail: 'Access denied.' },
      { status: 403, statusText: 'Forbidden' }
    );

    expect(status).toBe(403);
  });

  it('should propagate role assignment errors', () => {
    let status = 0;

    service.assignRole(12, 'Admin').subscribe({
      error: (err) => (status = err.status),
    });

    const req = httpMock.expectOne(`${apiUrl}/12/role`);

    req.flush(
      { detail: 'Role assignment failed.' },
      { status: 400, statusText: 'Bad Request' }
    );

    expect(status).toBe(400);
  });

  it('should propagate account deactivation errors', () => {
    let status = 0;

    service.deactivateUser(999).subscribe({
      error: (err) => (status = err.status),
    });

    const req = httpMock.expectOne(`${apiUrl}/999/deactivate`);

    req.flush(
      { detail: 'User not found.' },
      { status: 404, statusText: 'Not Found' }
    );

    expect(status).toBe(404);
  });
});
