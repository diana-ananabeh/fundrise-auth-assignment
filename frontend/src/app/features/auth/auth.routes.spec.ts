
import { describe, it, expect } from 'vitest';

import { AUTH_ROUTES } from './auth.routes';

import { guestGuard } from '../../core/guards/guest.guard';

import { Register } from './pages/register/register';
import { Login } from './pages/login/login';

describe('AUTH_ROUTES', () => {
  it('should define the registration route', () => {
    const route = AUTH_ROUTES.find(
      route => route.path === 'register'
    );

    expect(route).toBeDefined();
  });

  it('should protect registration with guestGuard', () => {
    const route = AUTH_ROUTES.find(
      route => route.path === 'register'
    );

    expect(route?.canActivate).toContain(guestGuard);
  });

  it('should lazy-load the Register component', async () => {
    const route = AUTH_ROUTES.find(
      route => route.path === 'register'
    );

    expect(route?.loadComponent).toBeDefined();

    const component = await route!.loadComponent!();

    expect(component).toBe(Register);
  });

  it('should define the registration page title', () => {
    const route = AUTH_ROUTES.find(
      route => route.path === 'register'
    );

    expect(route?.title).toBe('Register | FundRise');
  });

  it('should preserve the existing login route', () => {
    const route = AUTH_ROUTES.find(
      route => route.path === 'login'
    );

    expect(route).toBeDefined();
    expect(route?.canActivate).toContain(guestGuard);
    expect(route?.title).toBe('Login | FundRise');
  });

  it('should lazy-load the Login component', async () => {
    const route = AUTH_ROUTES.find(
      route => route.path === 'login'
    );

    expect(route?.loadComponent).toBeDefined();

    const component = await route!.loadComponent!();

    expect(component).toBe(Login);
  });
});
