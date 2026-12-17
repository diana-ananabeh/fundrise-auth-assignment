import { SOCIAL_ROUTES } from './social.routes';
import { authGuard } from '../../core/guards/auth.guard';

describe('SOCIAL_ROUTES', () => {
  it('should protect /followed with authGuard and roleGuard', () => {
    const followedRoute = SOCIAL_ROUTES.find((r) => r.path === 'followed');
    expect(followedRoute).toBeDefined();
    expect(followedRoute?.canActivate?.length).toBe(2);
    expect(followedRoute?.canActivate?.[0]).toBe(authGuard);
  });
});
