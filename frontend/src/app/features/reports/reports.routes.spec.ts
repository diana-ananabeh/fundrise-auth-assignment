import { REPORTS_ROUTES } from './reports.routes';
import { routes } from '../../app.routes';
import { authGuard } from '../../core/guards/auth.guard';
import { Reports } from './pages/reports/reports';

describe('Reports routes', () => {
  it('should register the default reports page with lazy loading', async () => {
    const route = REPORTS_ROUTES.find((item) => item.path === '');

    expect(route).toBeDefined();
    expect(route?.title).toBe('Financial Reports | FundRise');
    expect(route?.loadComponent).toBeDefined();
    expect(await route?.loadComponent?.()).toBe(Reports);
  });

  it('should register reports under the protected dashboard routes', () => {
    const route = routes
      .flatMap((item) => item.children ?? [])
      .find((item) => item.path === 'reports');

    expect(route).toBeDefined();
    expect(route?.canActivate).toContain(authGuard);
    expect(route?.canActivateChild).toContain(authGuard);
    expect(route?.canActivate?.length).toBe(2);
    expect(route?.loadChildren).toBeDefined();
  });
});
