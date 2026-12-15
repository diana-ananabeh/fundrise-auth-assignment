import { Routes } from '@angular/router';

/**
 * Temporary owner dashboard route until FE-29
 * implements the actual owner dashboard page.
 *
 * Protected by authGuard and roleGuard in app.routes.ts.
 */
export const OWNER_ROUTES: Routes = [
  {
    path: 'dashboard',
    pathMatch: 'full',
    title: 'Campaign Owner Dashboard | FundRise',
    children: [],
  },
];
