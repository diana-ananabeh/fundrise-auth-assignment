import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  CanActivateFn,
  provideRouter,
  Router,
  RouterStateSnapshot,
} from '@angular/router';

import { AuthService } from '../../core/auth/auth.service';
import { authGuard } from '../../core/guards/auth.guard';
import { ToastService } from '../../core/toast/toast.service';
import { PLEDGES_ROUTES } from './pledges.routes';

describe('PLEDGES_ROUTES', () => {
  const auth = {
    checkExpiry: vi.fn(),
    isLoggedIn: vi.fn(),
    getRole: vi.fn(),
  };

  const toast = {
    showError: vi.fn(),
  };

  const route = PLEDGES_ROUTES.find(
    (r) => r.path === 'my-pledges',
  )!;

  const state = {
    url: '/my-pledges',
  } as RouterStateSnapshot;

  let router: Router;

  beforeEach(() => {
    vi.resetAllMocks();

    auth.isLoggedIn.mockReturnValue(true);

    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: auth },
        { provide: ToastService, useValue: toast },
      ],
    });

    router = TestBed.inject(Router);
  });

  function runRoleGuard() {
    const guard = route.canActivate![1] as CanActivateFn;

    return TestBed.runInInjectionContext(() =>
      guard(new ActivatedRouteSnapshot(), state),
    );
  }

  it('should protect my-pledges with auth and role guards', () => {
    expect(route).toBeDefined();
    expect(route.canActivate).toHaveLength(2);
    expect(route.canActivate![0]).toBe(authGuard);
    expect(typeof route.canActivate![1]).toBe('function');
  });

  it.each(['Backer', 'CampaignOwner'])(
    'should allow the %s role',
    (role) => {
      auth.getRole.mockReturnValue(role);

      expect(runRoleGuard()).toBe(true);
      expect(toast.showError).not.toHaveBeenCalled();
    },
  );

  it('should deny the Admin role', () => {
    auth.getRole.mockReturnValue('Admin');

    expect(runRoleGuard()).toEqual(
      router.createUrlTree(['/campaigns']),
    );

    expect(toast.showError).toHaveBeenCalledWith(
      'You do not have permission to access this page.',
    );
  });

  it('should redirect unauthenticated users to login', () => {
    auth.isLoggedIn.mockReturnValue(false);

    expect(runRoleGuard()).toEqual(
      router.createUrlTree(['/login'], {
        queryParams: {
          returnUrl: '/my-pledges',
        },
      }),
    );
  });
});