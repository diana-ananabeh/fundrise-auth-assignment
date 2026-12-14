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

import { authGuard } from './auth.guard';
import { AuthService } from '../services/auth.service';

describe('authGuard', () => {
  let router: Router;

  const authMock = {
    checkExpiry: vi.fn(),
    isLoggedIn: vi.fn(),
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

  function executeGuard(url: string) {
    return TestBed.runInInjectionContext(() =>
      authGuard(
        {} as ActivatedRouteSnapshot,
        { url } as RouterStateSnapshot
      )
    );
  }

  it('should allow authenticated users', () => {
    authMock.isLoggedIn.mockReturnValue(true);

    expect(executeGuard('/profile')).toBe(true);
  });

  it('should redirect unauthenticated users to login', () => {
    authMock.isLoggedIn.mockReturnValue(false);

    const result = executeGuard('/profile') as UrlTree;

    expect(router.serializeUrl(result)).toBe(
      '/login?returnUrl=%2Fprofile'
    );
  });

  it('should preserve the requested return URL', () => {
    authMock.isLoggedIn.mockReturnValue(false);

    const result = executeGuard(
      '/admin/dashboard'
    ) as UrlTree;

    expect(result.queryParams['returnUrl']).toBe(
      '/admin/dashboard'
    );
  });

  it('should preserve query parameters and fragments', () => {
    authMock.isLoggedIn.mockReturnValue(false);

    const url = '/profile?tab=settings#details';
    const result = executeGuard(url) as UrlTree;

    expect(result.queryParams['returnUrl']).toBe(url);
  });

  it('should preserve payment callback parameters', () => {
    authMock.isLoggedIn.mockReturnValue(false);

    const url =
      '/payment/success?token=TEST123&PayerID=TEST456';

    const result = executeGuard(url) as UrlTree;

    expect(result.queryParams['returnUrl']).toBe(url);
  });

  it('should check session expiry before allowing access', () => {
    authMock.isLoggedIn.mockReturnValue(true);

    executeGuard('/profile');

    expect(authMock.checkExpiry).toHaveBeenCalledOnce();

    expect(
      authMock.checkExpiry.mock.invocationCallOrder[0]
    ).toBeLessThan(
      authMock.isLoggedIn.mock.invocationCallOrder[0]
    );
  });

  it('should redirect users when their session expires', () => {
    authMock.isLoggedIn.mockReturnValue(true);

    authMock.checkExpiry.mockImplementation(() => {
      authMock.isLoggedIn.mockReturnValue(false);
    });

    const result = executeGuard('/profile') as UrlTree;

    expect(router.serializeUrl(result)).toBe(
      '/login?returnUrl=%2Fprofile'
    );
  });
});