import { Routes } from '@angular/router';
import { PublicLayout } from './layouts/public-layout/public-layout';
import { DashboardLayout } from './layouts/dashboard-layout/dashboard-layout';
import { NotFound } from './shared/not-found/not-found';

export const routes: Routes = [
  {
    path: '',
    component: PublicLayout,
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'campaigns' },
      {
        path: 'fe10-demo',
        loadComponent: () =>
          import('./features/dev/fe10-demo/fe10-demo').then((m) => m.Fe10DemoPage),
        title: 'FE-10 Shared UI Demo | FundRise',
      },
      {
        path: 'campaigns/:id/updates',
        redirectTo: 'campaigns/:id',
        pathMatch: 'full',
      },
      {
        path: 'campaigns',
        loadChildren: () =>
          import('./features/campaigns/campaigns.routes').then(
            (m) => m.CAMPAIGNS_ROUTES
          ),
      },
      {
        path: '',
        loadChildren: () =>
          import('./features/auth/auth.routes').then((m) => m.AUTH_ROUTES),
      },
      {
        path: 'profile',
        title: 'Profile | FundRise',
        loadChildren: () =>
          import('./features/profile/profile.routes').then(
            (m) => m.PROFILE_ROUTES
          ),
      },
      {
        path: '',
        loadChildren: () =>
          import('./features/pledges/pledges.routes').then(
            (m) => m.PLEDGES_ROUTES
          ),
      },
      {
        path: '',
        loadChildren: () =>
          import('./features/social/social.routes').then(
            (m) => m.SOCIAL_ROUTES
          ),
      },
      {
        path: 'notifications',
        loadChildren: () =>
          import('./features/notifications/notifications.routes').then(
            (m) => m.NOTIFICATIONS_ROUTES
          ),
      },
    ],
  },
  {
    path: '',
    component: DashboardLayout,
    children: [
      {
        path: 'admin/fe10-demo',
        loadComponent: () =>
          import('./features/dev/fe10-demo/fe10-demo').then((m) => m.Fe10DemoPage),
        title: 'FE-10 Shared UI Demo | FundRise Dashboard',
      },
      {
        path: 'owner',
        loadChildren: () =>
          import('./features/owner/owner.routes').then((m) => m.OWNER_ROUTES),
      },
      {
        path: 'reports',
        loadChildren: () =>
          import('./features/reports/reports.routes').then(
            (m) => m.REPORTS_ROUTES
          ),
      },
      {
        path: 'admin/campaigns/:id/review',
        redirectTo: ({ params }) => `/admin/review?campaignId=${params['id']}`,
        pathMatch: 'full',
      },
      {
        path: 'admin',
        loadChildren: () =>
          import('./features/admin/admin.routes').then((m) => m.ADMIN_ROUTES),
      },
    ],
  },
  { path: '**', component: NotFound },
];