import { Routes } from '@angular/router';

/**
 * TEMPORARY (FE-02): lets /campaigns resolve so PublicLayout renders.
 * DELETE this when the real campaign routes land.
 */
export const CAMPAIGNS_ROUTES: Routes = [
  {
    path: '',
    pathMatch: 'full',
    title: 'Campaigns | FundRise',
    children: []
  }
];