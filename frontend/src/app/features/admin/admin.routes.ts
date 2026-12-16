import { Routes } from '@angular/router';

/**
 * The entire admin route tree is protected in app.routes.ts
 * by authGuard and roleGuard('Admin').
 */
export const ADMIN_ROUTES: Routes = [
  {
    path: 'dashboard',
    pathMatch: 'full',
    title: 'Admin Dashboard | FundRise',
    children: []
  },
  {
    path: 'review',
    title: 'Admin Review Queue | FundRise',
    loadComponent: () =>
      import('./pages/review/review-queue.component').then((m) => m.ReviewQueueComponent)
  },
  {
    path: 'campaigns/:id/review',
    title: 'Admin Review Queue | FundRise',
    loadComponent: () =>
      import('./pages/review/review-queue.component').then((m) => m.ReviewQueueComponent)
  }
];
