import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../auth/auth.service';
import { ToastService } from '../toast/toast.service';
import type { Role } from '../models/role';

export const roleGuard = (...allowedRoles: Role[]): CanActivateFn => {
  return (_route, state) => {
    const auth = inject(AuthService);
    const router = inject(Router);
    const toast = inject(ToastService);

    auth.checkExpiry();

    if (!auth.isLoggedIn()) {
      return router.createUrlTree(['/login'], {
        queryParams: {
          returnUrl: state.url
        }
      });
    }

    const role = auth.getRole();

    if (role && allowedRoles.includes(role)) {
      return true;
    }

    toast.showError(
      'You do not have permission to access this page.'
    );

    return router.createUrlTree(['/campaigns']);
  };
};