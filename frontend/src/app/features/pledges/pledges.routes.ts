import { Routes } from '@angular/router';
import { authGuard } from '../../core/guards/auth.guard';
import { roleGuard } from '../../core/guards/role.guard';

export const PLEDGES_ROUTES: Routes = [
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