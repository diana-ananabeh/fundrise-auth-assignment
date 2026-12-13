import { Routes } from '@angular/router';

/**
 * TEMPORARY (FE-02): lets /admin/dashboard resolve so DashboardLayout renders.
 * Keep it FIRST (and outside any guarded parent) while testing.
 * DELETE this when the real admin routes land.
 */
export const ADMIN_ROUTES: Routes = [
  {
    path: 'dashboard',
    pathMatch: 'full',
    title: 'Admin Dashboard | FundRise',
    children: []
  }
];