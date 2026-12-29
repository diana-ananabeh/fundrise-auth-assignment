import { Routes } from '@angular/router';

import type { DashboardRouteData } from '../../layouts/dashboard-layout/dashboard-route-data';

/**
 * The entire admin route tree is protected in app.routes.ts
 * by authGuard and roleGuard('Admin').
 */
export const ADMIN_ROUTES: Routes = [
  {
    path: 'campaigns',
    pathMatch: 'full',
    title: 'Campaigns | FundRise',
    data: {
      dashboardTitle: 'Campaigns',
      dashboardBreadcrumb: 'Campaigns',
      dashboardTitleKey: 'dashboard.page.campaigns',
      dashboardBreadcrumbKey: 'dashboard.page.campaigns',
    } satisfies DashboardRouteData,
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
      dashboardTitle: 'Admin Dashboard',
      dashboardBreadcrumb: 'Dashboard',
      dashboardTitleKey: 'dashboard.title.admin',
      dashboardBreadcrumbKey: 'dashboard.breadcrumb.home',
      dashboardHome: true,
    } satisfies DashboardRouteData,
    loadComponent: () =>
      import('./pages/dashboard/admin-dashboard.component').then(
        (m) => m.AdminDashboardComponent,
      ),
  },
  {
    path: 'review',
    title: 'Admin Review Queue | FundRise',
    data: {
      dashboardTitle: 'Campaign Review Queue',
      dashboardBreadcrumb: 'Campaign Review',
      dashboardTitleKey: 'dashboard.page.reviewQueue',
      dashboardBreadcrumbKey: 'dashboard.page.review',
    } satisfies DashboardRouteData,
    loadComponent: () =>
      import('./pages/review/review-queue.component').then(
        (m) => m.ReviewQueueComponent,
      ),
  },
  {
    path: 'campaigns/:id/review',
    title: 'Admin Review Queue | FundRise',
    data: {
      dashboardTitle: 'Campaign Review',
      dashboardBreadcrumb: 'Campaign Review',
      dashboardTitleKey: 'dashboard.page.review',
      dashboardBreadcrumbKey: 'dashboard.page.review',
    } satisfies DashboardRouteData,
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
      dashboardTitle: 'Manage Users',
      dashboardBreadcrumb: 'Manage Users',
      dashboardTitleKey: 'dashboard.page.users',
      dashboardBreadcrumbKey: 'dashboard.page.users',
    } satisfies DashboardRouteData,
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
      dashboardTitle: 'Background Jobs',
      dashboardBreadcrumb: 'Jobs',
      dashboardTitleKey: 'dashboard.page.jobs',
      dashboardBreadcrumbKey: 'dashboard.breadcrumb.jobs',
    } satisfies DashboardRouteData,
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
      dashboardTitle: 'Categories',
      dashboardBreadcrumb: 'Categories',
      dashboardTitleKey: 'dashboard.page.categories',
      dashboardBreadcrumbKey: 'dashboard.page.categories',
    } satisfies DashboardRouteData,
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
      dashboardTitle: 'Audit Log',
      dashboardBreadcrumb: 'Audit Log',
      dashboardTitleKey: 'dashboard.page.auditLogs',
      dashboardBreadcrumbKey: 'dashboard.page.auditLogs',
    } satisfies DashboardRouteData,
    loadComponent: () =>
      import('./pages/audit-logs/audit-logs').then(
        (m) => m.AuditLogs,
      ),
  },
];