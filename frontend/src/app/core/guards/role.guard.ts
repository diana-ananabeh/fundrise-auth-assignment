import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';
import type { Role } from '../models/role';

export const roleGuard = (...allowedRoles: Role[]): CanActivateFn => {
  return (_route, state) => {
    const auth = inject(AuthService);
    const router = inject(Router);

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

    return router.createUrlTree(['/campaigns']);
  };
};