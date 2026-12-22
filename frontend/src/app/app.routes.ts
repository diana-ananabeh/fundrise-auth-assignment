import { Routes } from '@angular/router';
import { PublicLayout } from './layouts/public-layout/public-layout';
import { DashboardLayout } from './layouts/dashboard-layout/dashboard-layout';
import { NotFound } from './shared/not-found/not-found';
import { authGuard } from './core/guards/auth.guard';
import { roleGuard } from './core/guards/role.guard';

export const routes: Routes = [
  {
    path: '',
    component: PublicLayout,
    children: [
      {
        path: '',
        loadChildren: () =>
          import('./features/home/home.routes').then(
            (m) => m.HOME_ROUTES
          ),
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
          import('./features/auth/auth.routes').then(
            (m) => m.AUTH_ROUTES
          ),
      },
      {
        path: 'profile',
        title: 'Profile | FundRise',
        canActivate: [authGuard],
        canActivateChild: [authGuard],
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
        canActivate: [authGuard],
        canActivateChild: [authGuard],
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
        path: 'owner',
        canActivate: [authGuard, roleGuard('CampaignOwner')],
        canActivateChild: [authGuard, roleGuard('CampaignOwner')],
        loadChildren: () =>
          import('./features/owner/owner.routes').then(
            (m) => m.OWNER_ROUTES
          ),
      },
      {
        path: 'reports',
        canActivate: [authGuard, roleGuard('CampaignOwner', 'Admin')],
        canActivateChild: [authGuard, roleGuard('CampaignOwner', 'Admin')],
        loadChildren: () =>
          import('./features/reports/reports.routes').then(
            (m) => m.REPORTS_ROUTES
          ),
      },
      {
        path: 'admin',
        canActivate: [authGuard, roleGuard('Admin')],
        canActivateChild: [authGuard, roleGuard('Admin')],
        loadChildren: () =>
          import('./features/admin/admin.routes').then(
            (m) => m.ADMIN_ROUTES
          ),
      },
    ],
  },
  {
    path: '**',
    component: NotFound,
  },
];