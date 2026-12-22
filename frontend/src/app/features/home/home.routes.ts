import { Routes } from '@angular/router';

export const HOME_ROUTES: Routes = [
  {
    path: '',
    title: 'FundRise — Transparent Crowdfunding',
    loadComponent: () => import('./pages/home/home').then((m) => m.HomePage),
  },
  {
    path: 'about',
    title: 'About | FundRise',
    loadComponent: () => import('./pages/about/about').then((m) => m.AboutPage),
  },
];
