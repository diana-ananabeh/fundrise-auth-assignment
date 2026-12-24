import { Routes } from '@angular/router';
import type { DashboardRouteData } from '../../layouts/dashboard-layout/dashboard-route-data';

/**
 * Campaign Owner routes (dashboard layout, roleGuard in app.routes.ts).
 * FE-17: create / edit campaign form
 * FE-19: my campaigns list, submit and resubmit
 * FE-29: owner dashboard
 */
export const OWNER_ROUTES: Routes = [
  {
    path: 'dashboard',
    pathMatch: 'full',
    title: 'Campaign Owner Dashboard | FundRise',
    data: {
      dashboardTitle: 'Campaign Owner Dashboard',
      dashboardBreadcrumb: 'Dashboard',
      dashboardHome: true,
    } satisfies DashboardRouteData,
    loadComponent: () =>
      import('./pages/dashboard/owner-dashboard.component').then((m) => m.OwnerDashboardComponent),
  },
  {
    path: 'campaigns',
    pathMatch: 'full',
    title: 'My campaigns | FundRise',
    data: {
      dashboardTitle: 'My Campaigns',
      dashboardBreadcrumb: 'My Campaigns',
    } satisfies DashboardRouteData,
    loadComponent: () => import('./pages/my-campaigns/my-campaigns').then((m) => m.MyCampaignsPage),
  },
  {
    path: 'campaigns/new',
    title: 'Create campaign | FundRise',
    data: {
      dashboardTitle: 'Create Campaign',
      dashboardBreadcrumb: 'Create Campaign',
    } satisfies DashboardRouteData,
    loadComponent: () =>
      import('./pages/campaign-form/campaign-form').then((m) => m.CampaignFormPage),
  },
  {
    path: 'campaigns/:id/edit',
    title: 'Edit campaign | FundRise',
    data: {
      dashboardTitle: 'Edit Campaign',
      dashboardBreadcrumb: 'Edit Campaign',
    } satisfies DashboardRouteData,
    loadComponent: () =>
      import('./pages/campaign-form/campaign-form').then((m) => m.CampaignFormPage),
  },
];
