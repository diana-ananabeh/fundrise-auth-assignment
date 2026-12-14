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

import { guestGuard } from './guest.guard';
import { AuthService } from '../services/auth.service';

describe('guestGuard', () => {
  let router: Router;

  const authMock = {
    checkExpiry: vi.fn(),
    isLoggedIn: vi.fn(),
    role: vi.fn(),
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
      ],
    });

    router = TestBed.inject(Router);
  });

  function executeGuard(url = '/login') {
    return TestBed.runInInjectionContext(() =>
      guestGuard(
        {} as ActivatedRouteSnapshot,
        { url } as RouterStateSnapshot
      )
    );
  }

  it('should allow unauthenticated users to access login', () => {
    authMock.isLoggedIn.mockReturnValue(false);

    expect(executeGuard('/login')).toBe(true);
  });

  it('should allow unauthenticated users to access register', () => {
    authMock.isLoggedIn.mockReturnValue(false);

    expect(executeGuard('/register')).toBe(true);
  });

  it('should redirect authenticated Admin to admin dashboard', () => {
    authMock.isLoggedIn.mockReturnValue(true);
    authMock.role.mockReturnValue('Admin');

    const result = executeGuard() as UrlTree;

    expect(router.serializeUrl(result)).toBe(
      '/admin/dashboard'
    );
  });

  it('should redirect authenticated Backer to campaigns', () => {
    authMock.isLoggedIn.mockReturnValue(true);
    authMock.role.mockReturnValue('Backer');

    const result = executeGuard() as UrlTree;

    expect(router.serializeUrl(result)).toBe('/campaigns');
  });

  it('should redirect authenticated CampaignOwner to campaigns', () => {
    authMock.isLoggedIn.mockReturnValue(true);
    authMock.role.mockReturnValue('CampaignOwner');

    const result = executeGuard() as UrlTree;

    expect(router.serializeUrl(result)).toBe('/campaigns');
  });

  it('should redirect authenticated users away from register', () => {
    authMock.isLoggedIn.mockReturnValue(true);
    authMock.role.mockReturnValue('Backer');

    const result = executeGuard('/register') as UrlTree;

    expect(router.serializeUrl(result)).toBe('/campaigns');
  });

  it('should check session expiry before checking authentication', () => {
    authMock.isLoggedIn.mockReturnValue(false);

    executeGuard();

    expect(authMock.checkExpiry).toHaveBeenCalledOnce();

    expect(
      authMock.checkExpiry.mock.invocationCallOrder[0]
    ).toBeLessThan(
      authMock.isLoggedIn.mock.invocationCallOrder[0]
    );
  });

  it('should allow login when the existing session has expired', () => {
    authMock.isLoggedIn.mockReturnValue(true);

    authMock.checkExpiry.mockImplementation(() => {
      authMock.isLoggedIn.mockReturnValue(false);
    });

    expect(executeGuard('/login')).toBe(true);

    expect(authMock.role).not.toHaveBeenCalled();
  });
});