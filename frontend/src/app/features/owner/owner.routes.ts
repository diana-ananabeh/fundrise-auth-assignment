
import { Routes } from '@angular/router';

/**
 * Campaign Owner routes.
 * Protected by authGuard and roleGuard in app.routes.ts.
 *
 * FE-17: Create / edit campaign form.
 * FE-19: My campaigns list, submit and resubmit.
 * FE-29: Owner dashboard.
 */

export const OWNER_ROUTES: Routes = [
  {
    path: 'dashboard',
    pathMatch: 'full',
    title: 'Campaign Owner Dashboard | FundRise',

    data: {
      heading: 'Campaign Owner Dashboard',
      description:
        'Monitor funding activity and reward-tier performance.',
      breadcrumb: 'Overview',
    },

    loadComponent: () =>
      import('./pages/dashboard/owner-dashboard.component').then(
        (m) => m.OwnerDashboardComponent,
      ),
  },

  {
    path: 'campaigns',
    pathMatch: 'full',
    title: 'My campaigns | FundRise',

    data: {
      heading: 'My Campaigns',
      description:
        'Manage and monitor your fundraising campaigns.',
      breadcrumb: 'My Campaigns',
    },

    loadComponent: () =>
      import('./pages/my-campaigns/my-campaigns').then(
        (m) => m.MyCampaignsPage,
      ),
  },

  {
    path: 'campaigns/new',
    title: 'Create campaign | FundRise',

    data: {
      heading: 'Create Campaign',
      description:
        'Create a new fundraising campaign.',
      breadcrumb: 'Create Campaign',
    },

    loadComponent: () =>
      import('./pages/campaign-form/campaign-form').then(
        (m) => m.CampaignFormPage,
      ),
  },

  {
    path: 'campaigns/:id/edit',
    title: 'Edit campaign | FundRise',

    data: {
      heading: 'Edit Campaign',
      description:
        'Update your campaign details.',
      breadcrumb: 'Edit Campaign',
    },

    loadComponent: () =>
      import('./pages/campaign-form/campaign-form').then(
        (m) => m.CampaignFormPage,
      ),
  },
];
