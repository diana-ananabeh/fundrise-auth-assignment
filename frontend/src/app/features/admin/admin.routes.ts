import { Routes } from '@angular/router';

/**
 * Temporary admin dashboard route until the real admin pages are implemented.
 * The entire admin route tree is protected in app.routes.ts
 * by authGuard and roleGuard('Admin').
 */
export const ADMIN_ROUTES: Routes = [
  {
    path: 'dashboard',
    pathMatch: 'full',
    title: 'Admin Dashboard | FundRise',
    children: []
  }
];