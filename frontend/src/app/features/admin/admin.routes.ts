import { Routes } from '@angular/router';

/**
 * TODO(FE-07): TEMPORARY FE-02 stub. It lets /admin/dashboard resolve so
 * DashboardLayout renders, and it is currently NOT guarded.
 * FE-07 must replace this file's routes with the real admin routes and protect
 * the whole /admin tree with authGuard + roleGuard('Admin').
 * Do not keep this route outside a guarded parent after FE-07.
 */
export const ADMIN_ROUTES: Routes = [
  {
    path: 'dashboard',
    pathMatch: 'full',
    title: 'Admin Dashboard | FundRise',
    children: []
  }
];
