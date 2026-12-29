
import { Routes } from '@angular/router';

import { PublicLayout } from './layouts/public-layout/public-layout';

import { NotFound } from './shared/not-found/not-found';

import { authGuard } from './core/guards/auth.guard';
import { roleGuard } from './core/guards/role.guard';

export const routes: Routes = [
  // Public website routes.

  {
    path: '',
    component: PublicLayout,

    children: [
      {
        path: '',

        loadChildren: () =>
          import('./features/home/home.routes').then(
            (m) => m.HOME_ROUTES,
          ),
      },

      {
        path: 'campaigns',

        loadChildren: () =>
          import('./features/campaigns/campaigns.routes').then(
            (m) => m.CAMPAIGNS_ROUTES,
          ),
      },

      {
        path: '',

        loadChildren: () =>
          import('./features/auth/auth.routes').then(
            (m) => m.AUTH_ROUTES,
          ),
      },

      {
        path: 'profile',
        title: 'Profile | FundRise',

        canActivate: [authGuard],
        canActivateChild: [authGuard],

        loadChildren: () =>
          import('./features/profile/profile.routes').then(
            (m) => m.PROFILE_ROUTES,
          ),
      },

      {
        path: '',

        loadChildren: () =>
          import('./features/pledges/pledges.routes').then(
            (m) => m.PLEDGES_ROUTES,
          ),
      },

      {
        path: '',

        loadChildren: () =>
          import('./features/social/social.routes').then(
            (m) => m.SOCIAL_ROUTES,
          ),
      },

      {
        path: 'notifications',

        canActivate: [authGuard],
        canActivateChild: [authGuard],

        loadChildren: () =>
          import('./features/notifications/notifications.routes').then(
            (m) => m.NOTIFICATIONS_ROUTES,
          ),
      },
    ],
  },

  // Protected dashboard routes.

  {
    path: '',
    // Only admins and owners need this shell, so it stays out of the initial bundle.
    loadComponent: () =>
      import('./layouts/dashboard-layout/dashboard-layout').then(
        (m) => m.DashboardLayout,
      ),

    children: [
      // Campaign Owner dashboard.

      {
        path: 'owner',

        canActivate: [
          authGuard,
          roleGuard('CampaignOwner'),
        ],

        canActivateChild: [
          authGuard,
          roleGuard('CampaignOwner'),
        ],

        loadChildren: () =>
          import('./features/owner/owner.routes').then(
            (m) => m.OWNER_ROUTES,
          ),
      },

      // Financial reports shared by Admin and Owner.

      {
        path: 'reports',

        data: {
          heading: 'Financial Reports',
          description:
            'Export campaign financial reports in Excel or PDF format.',
          breadcrumb: 'Reports',
        },

        canActivate: [
          authGuard,
          roleGuard('CampaignOwner', 'Admin'),
        ],

        canActivateChild: [
          authGuard,
          roleGuard('CampaignOwner', 'Admin'),
        ],

        loadChildren: () =>
          import('./features/reports/reports.routes').then(
            (m) => m.REPORTS_ROUTES,
          ),
      },

      // Admin dashboard.

      {
        path: 'admin',

        canActivate: [
          authGuard,
          roleGuard('Admin'),
        ],

        canActivateChild: [
          authGuard,
          roleGuard('Admin'),
        ],

        loadChildren: () =>
          import('./features/admin/admin.routes').then(
            (m) => m.ADMIN_ROUTES,
          ),
      },
    ],
  },

  // Fallback route.

  {
    path: '**',
    component: NotFound,
  },
];
