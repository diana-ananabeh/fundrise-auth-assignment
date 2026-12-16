import { Routes } from '@angular/router';
import { authGuard } from '../../core/guards/auth.guard';
import { roleGuard } from '../../core/guards/role.guard';
import { FollowedCampaignsComponent } from './pages/followed-campaigns/followed-campaigns.component';

export const SOCIAL_ROUTES: Routes = [
  {
    path: 'followed',
    title: 'Campaigns I Follow | FundRise',
    canActivate: [authGuard, roleGuard('Backer', 'CampaignOwner')],
    component: FollowedCampaignsComponent
  }
];
