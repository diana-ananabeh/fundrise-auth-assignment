import { Routes } from '@angular/router';

/**
 * The entire admin route tree is protected in app.routes.ts
 * by authGuard and roleGuard('Admin').
 */
export const ADMIN_ROUTES: Routes = [
  {
    path: 'campaigns',
    pathMatch: 'full',
    title: 'Live Campaigns | FundRise',
    loadComponent: () =>
      import('./pages/live-campaigns/live-campaigns.component').then(
        (m) => m.LiveCampaignsComponent,
      ),
  },
  {
  path: 'dashboard',
  pathMatch: 'full',
  title: 'Admin Dashboard | FundRise',
  loadComponent: () =>
    import('./pages/dashboard/admin-dashboard.component').then(
      (m) => m.AdminDashboardComponent,
    ),
},
  {
    path: 'review',
    title: 'Admin Review Queue | FundRise',
    loadComponent: () =>
      import('./pages/review/review-queue.component').then((m) => m.ReviewQueueComponent),
  },
  {
    path: 'campaigns/:id/review',
    title: 'Admin Review Queue | FundRise',
    loadComponent: () =>
      import('./pages/review/review-queue.component').then((m) => m.ReviewQueueComponent),
  },
  {
    path: 'users',
    pathMatch: 'full',
    title: 'User Management | FundRise',
    loadComponent: () =>
      import('./pages/users/users.component').then((m) => m.UsersComponent),
  },
  {
    path: 'jobs',
    pathMatch: 'full',
    title: 'Admin Jobs | FundRise',
    loadComponent: () =>
      import('./pages/jobs/jobs.component').then((m) => m.JobsComponent),
  },
  {
    path: 'categories',
    pathMatch: 'full',
    title: 'Categories | FundRise',
    loadComponent: () =>
      import('./pages/categories/categories.component').then(
        (m) => m.CategoriesComponent,
      ),
  },
  {
    path: 'audit-logs',
    pathMatch: 'full',
    title: 'Audit Log | FundRise',
    loadComponent: () =>
      import('./pages/audit-logs/audit-logs').then(
        (m) => m.AuditLogs,
      ),
  },
];
