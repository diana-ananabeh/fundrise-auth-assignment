import { Routes } from '@angular/router';

/**
 * Public campaign routes (list + details).
 * FE-15: /campaigns → CampaignListPage
 * FE-16: /campaigns/:id → CampaignDetailsPage
 */
export const CAMPAIGNS_ROUTES: Routes = [
  {
    path: '',
    pathMatch: 'full',
    title: 'Campaigns | FundRise',
    loadComponent: () =>
      import('./pages/campaign-list/campaign-list').then(
        (m) => m.CampaignListPage
      ),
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
