import { Routes } from '@angular/router';
import { authGuard } from '../../core/guards/auth.guard';
import { roleGuard } from '../../core/guards/role.guard';

export const PLEDGES_ROUTES: Routes = [
  {
    path: 'paypal/return',
    title: 'Payment Confirmation | FundRise',
    canActivate: [authGuard, roleGuard('Backer', 'CampaignOwner')],
    loadComponent: () =>
      import('./pages/paypal-return/paypal-return').then(
        (m) => m.PaypalReturn
      ),
  },
  {
    path: 'paypal/cancel',
    title: 'Checkout Cancelled | FundRise',
    canActivate: [authGuard, roleGuard('Backer', 'CampaignOwner')],
    loadComponent: () =>
      import('./pages/paypal-cancel/paypal-cancel').then(
        (m) => m.PaypalCancel
      ),
  },
  {
    path: 'my-pledges',
    title: 'My Pledges | FundRise',
    canActivate: [
      authGuard,
      roleGuard('Backer', 'CampaignOwner'),
    ],
    loadComponent: () =>
      import('./pages/my-pledges/my-pledges').then(
        (m) => m.MyPledges
      ),
  },
];