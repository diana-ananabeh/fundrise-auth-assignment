import { Routes } from '@angular/router';
import type { DashboardRouteData } from '../../layouts/dashboard-layout/dashboard-route-data';

export const REPORTS_ROUTES: Routes = [
  {
    path: '',
    title: 'Financial Reports | FundRise',
    data: {
      dashboardTitle: 'Financial Reports',
      dashboardBreadcrumb: 'Reports',
    } satisfies DashboardRouteData,
    loadComponent: () => import('./pages/reports/reports').then((m) => m.Reports),
  },
];
