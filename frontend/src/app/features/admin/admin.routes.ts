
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

    data: {
      heading: 'Live Campaigns',
      description:
        'Monitor active fundraising campaigns.',
      breadcrumb: 'Live Campaigns',
    },

    loadComponent: () =>
      import('./pages/live-campaigns/live-campaigns.component').then(
        (m) => m.LiveCampaignsComponent,
      ),
  },

  {
    path: 'dashboard',
    pathMatch: 'full',
    title: 'Admin Dashboard | FundRise',

    data: {
      heading: 'Admin Dashboard',
      description:
        'Monitor platform performance and funding activity.',
      breadcrumb: 'Overview',
    },

    loadComponent: () =>
      import('./pages/dashboard/admin-dashboard.component').then(
        (m) => m.AdminDashboardComponent,
      ),
  },

  {
    path: 'review',
    title: 'Admin Review Queue | FundRise',

    data: {
      heading: 'Campaign Review',
      description:
        'Review submitted campaigns.',
      breadcrumb: 'Campaign Review',
    },

    loadComponent: () =>
      import('./pages/review/review-queue.component').then(
        (m) => m.ReviewQueueComponent,
      ),
  },

  {
    path: 'campaigns/:id/review',
    title: 'Admin Review Queue | FundRise',

    data: {
      heading: 'Campaign Review',
      description:
        'Review campaign details and submissions.',
      breadcrumb: 'Campaign Review',
    },

    loadComponent: () =>
      import('./pages/review/review-queue.component').then(
        (m) => m.ReviewQueueComponent,
      ),
  },

  {
    path: 'users',
    pathMatch: 'full',
    title: 'User Management | FundRise',

    data: {
      heading: 'User Management',
      description:
        'Manage platform users and roles.',
      breadcrumb: 'Manage Users',
    },

    loadComponent: () =>
      import('./pages/users/users.component').then(
        (m) => m.UsersComponent,
      ),
  },

  {
    path: 'jobs',
    pathMatch: 'full',
    title: 'Admin Jobs | FundRise',

    data: {
      heading: 'Background Jobs',
      description:
        'Monitor background processing jobs.',
      breadcrumb: 'Jobs',
    },

    loadComponent: () =>
      import('./pages/jobs/jobs.component').then(
        (m) => m.JobsComponent,
      ),
  },

  {
    path: 'categories',
    pathMatch: 'full',
    title: 'Categories | FundRise',

    data: {
      heading: 'Categories',
      description:
        'Manage campaign categories.',
      breadcrumb: 'Categories',
    },

    loadComponent: () =>
      import('./pages/categories/categories.component').then(
        (m) => m.CategoriesComponent,
      ),
  },

  {
    path: 'audit-logs',
    pathMatch: 'full',
    title: 'Audit Log | FundRise',

    data: {
      heading: 'Audit Log',
      description:
        'Review platform activity and audit records.',
      breadcrumb: 'Audit Log',
    },

    loadComponent: () =>
      import('./pages/audit-logs/audit-logs').then(
        (m) => m.AuditLogs,
      ),
  },
];
