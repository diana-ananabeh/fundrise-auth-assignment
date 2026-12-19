import { Routes } from '@angular/router';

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
    loadComponent: () =>
      import('./pages/dashboard/owner-dashboard.component').then(
        (m) => m.OwnerDashboardComponent
      ),
  },
  {
    path: 'campaigns',
    pathMatch: 'full',
    title: 'My campaigns | FundRise',
    loadComponent: () =>
      import('./pages/my-campaigns/my-campaigns').then(
        (m) => m.MyCampaignsPage
      ),
  },
  {
    path: 'campaigns/new',
    title: 'Create campaign | FundRise',
    loadComponent: () =>
      import('./pages/campaign-form/campaign-form').then(
        (m) => m.CampaignFormPage
      ),
  },
  {
    path: 'campaigns/:id/edit',
    title: 'Edit campaign | FundRise',
    loadComponent: () =>
      import('./pages/campaign-form/campaign-form').then(
        (m) => m.CampaignFormPage
      ),
  },
];