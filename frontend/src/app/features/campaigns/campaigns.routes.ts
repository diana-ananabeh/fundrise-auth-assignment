import { Routes } from '@angular/router';

/**
 * Public campaign routes (list + details).
 * FE-16: /campaigns/:id → CampaignDetailsPage
 * FE-15 (list) lands on path '' when implemented.
 */
export const CAMPAIGNS_ROUTES: Routes = [
  {
    path: '',
    pathMatch: 'full',
    title: 'Campaigns | FundRise',
    // FE-15 campaign list page will replace this empty children stub.
    children: [],
  },
  {
    path: ':id',
    title: 'Campaign | FundRise',
    loadComponent: () =>
      import('./pages/campaign-details/campaign-details').then(
        (m) => m.CampaignDetailsPage
      ),
  },
];
