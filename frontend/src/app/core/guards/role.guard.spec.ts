import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  RouterStateSnapshot,
  Router,
  UrlTree,
  provideRouter,
} from '@angular/router';

import {
  describe,
  it,
  expect,
  beforeEach,
  vi,
} from 'vitest';

import { roleGuard } from './role.guard';
import { AuthService } from '../auth/auth.service';
import { ToastService } from '../toast/toast.service';
import type { Role } from '../models/role';

describe('roleGuard', () => {
  let router: Router;

  const authMock = {
    checkExpiry: vi.fn(),
    isLoggedIn: vi.fn(),
    getRole: vi.fn(),
  };

  const toastMock = {
    showError: vi.fn(),
  };

  beforeEach(() => {
    vi.resetAllMocks();

    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: authMock,
        },
        {
          provide: ToastService,
          useValue: toastMock,
        },
      ],
    });

    router = TestBed.inject(Router);
  });

  function executeGuard(
    allowedRoles: Role[],
    url = '/admin/dashboard'
  ) {
    return TestBed.runInInjectionContext(() =>
      roleGuard(...allowedRoles)(
        {} as ActivatedRouteSnapshot,
        { url } as RouterStateSnapshot
      )
    );
  }

  it('should allow Admin to access admin routes', () => {
    authMock.isLoggedIn.mockReturnValue(true);
    authMock.getRole.mockReturnValue('Admin');

    expect(executeGuard(['Admin'])).toBe(true);
  });

  it('should allow CampaignOwner to access owner routes', () => {
    authMock.isLoggedIn.mockReturnValue(true);
    authMock.getRole.mockReturnValue('CampaignOwner');

    expect(
      executeGuard(['CampaignOwner'], '/owner/dashboard')
    ).toBe(true);
  });

  it('should allow Backer when Backer role is permitted', () => {
    authMock.isLoggedIn.mockReturnValue(true);
    authMock.getRole.mockReturnValue('Backer');

    expect(executeGuard(['Backer'])).toBe(true);
  });

  it('should redirect Backer from admin routes', () => {
    authMock.isLoggedIn.mockReturnValue(true);
    authMock.getRole.mockReturnValue('Backer');

    const result = executeGuard(['Admin']) as UrlTree;

    expect(router.serializeUrl(result)).toBe('/campaigns');
  });

  it('should redirect CampaignOwner from admin routes', () => {
    authMock.isLoggedIn.mockReturnValue(true);
    authMock.getRole.mockReturnValue('CampaignOwner');

    const result = executeGuard(['Admin']) as UrlTree;

    expect(router.serializeUrl(result)).toBe('/campaigns');
  });

  it('should redirect Admin from owner-only routes', () => {
    authMock.isLoggedIn.mockReturnValue(true);
    authMock.getRole.mockReturnValue('Admin');

    const result = executeGuard(
      ['CampaignOwner'],
      '/owner/dashboard'
    ) as UrlTree;

    expect(router.serializeUrl(result)).toBe('/campaigns');
  });

  it('should support multiple allowed roles', () => {
    authMock.isLoggedIn.mockReturnValue(true);
    authMock.getRole.mockReturnValue('Backer');

    expect(
      executeGuard(['Backer', 'CampaignOwner'])
    ).toBe(true);

    authMock.getRole.mockReturnValue('CampaignOwner');

    expect(
      executeGuard(['Backer', 'CampaignOwner'])
    ).toBe(true);
  });

  it('should redirect unauthenticated users to login', () => {
    authMock.isLoggedIn.mockReturnValue(false);

    const result = executeGuard(['Admin']) as UrlTree;

    expect(router.serializeUrl(result)).toBe(
      '/login?returnUrl=%2Fadmin%2Fdashboard'
    );

    expect(authMock.getRole).not.toHaveBeenCalled();
  });

  it('should preserve return URL query parameters', () => {
    authMock.isLoggedIn.mockReturnValue(false);

    const url = '/admin/review?campaignId=123';

    const result = executeGuard(
      ['Admin'],
      url
    ) as UrlTree;

    expect(result.queryParams['returnUrl']).toBe(url);
  });

  it('should redirect authenticated users without a role', () => {
    authMock.isLoggedIn.mockReturnValue(true);
    authMock.getRole.mockReturnValue(null);

    const result = executeGuard(['Admin']) as UrlTree;

    expect(router.serializeUrl(result)).toBe('/campaigns');
  });

  it('should check session expiry before checking authentication', () => {
    authMock.isLoggedIn.mockReturnValue(true);
    authMock.getRole.mockReturnValue('Admin');

    executeGuard(['Admin']);

    expect(authMock.checkExpiry).toHaveBeenCalledOnce();

    expect(
      authMock.checkExpiry.mock.invocationCallOrder[0]
    ).toBeLessThan(
      authMock.isLoggedIn.mock.invocationCallOrder[0]
    );
  });

  it('should redirect users when their session expires', () => {
    authMock.isLoggedIn.mockReturnValue(true);
    authMock.getRole.mockReturnValue('Admin');

    authMock.checkExpiry.mockImplementation(() => {
      authMock.isLoggedIn.mockReturnValue(false);
    });

    const result = executeGuard(['Admin']) as UrlTree;

    expect(router.serializeUrl(result)).toBe(
      '/login?returnUrl=%2Fadmin%2Fdashboard'
    );

    expect(authMock.getRole).not.toHaveBeenCalled();
  });

  it('should show an error toast when access is denied', () => {
    authMock.isLoggedIn.mockReturnValue(true);
    authMock.getRole.mockReturnValue('Backer');

    executeGuard(['Admin']);

    expect(toastMock.showError).toHaveBeenCalledExactlyOnceWith(
      'You do not have permission to access this page.'
    );
  });

  it('should not show an error toast when access is allowed', () => {
    authMock.isLoggedIn.mockReturnValue(true);
    authMock.getRole.mockReturnValue('Admin');

    expect(executeGuard(['Admin'])).toBe(true);

    expect(toastMock.showError).not.toHaveBeenCalled();
  });

  it('should not show a permission error toast for guests', () => {
    authMock.isLoggedIn.mockReturnValue(false);

    executeGuard(['Admin']);

    expect(toastMock.showError).not.toHaveBeenCalled();
  });
});