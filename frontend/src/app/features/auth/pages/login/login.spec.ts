import {
  ComponentFixture,
  TestBed
} from '@angular/core/testing';

import { HttpErrorResponse } from '@angular/common/http';

import {
  ActivatedRoute,
  Router,
  provideRouter,
  convertToParamMap
} from '@angular/router';

import { of, throwError, Subject } from 'rxjs';

import {
  describe,
  it,
  expect,
  beforeEach,
  afterEach,
  vi
} from 'vitest';

import { Login } from './login';

import { AuthService } from '../../../../core/auth/auth.service';

import type { LoginResponse } from '../../../../core/models/auth.models';
import type { Role } from '../../../../core/models/role';

describe('Login', () => {
  let component: Login;
  let fixture: ComponentFixture<Login>;
  let router: Router;

  let returnUrl: string | null;

  const authMock = {
    login: vi.fn(),
    isLoggedIn: vi.fn(),
    role: vi.fn(),
    checkExpiry: vi.fn()
  };

  function createResponse(
    role: Role = 'Backer'
  ): LoginResponse {
    return {
      id: 1,
      fullName: 'Test User',
      email: 'test@example.com',
      role,
      token: 'test-jwt-token',
      expiresAt: new Date(
        Date.now() + 60000
      ).toISOString()
    };
  }

  function fillValidForm(): void {
    component.loginForm.setValue({
      email: 'test@example.com',
      password: 'TestPassword123!'
    });
  }

  beforeEach(async () => {
    vi.resetAllMocks();

    returnUrl = null;

    authMock.login.mockReturnValue(
      of(createResponse())
    );

    authMock.isLoggedIn.mockReturnValue(true);
    authMock.role.mockReturnValue('Backer');

    await TestBed.configureTestingModule({
      imports: [Login],
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: authMock
        },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              get queryParamMap() {
                return convertToParamMap(
                  returnUrl
                    ? { returnUrl }
                    : {}
                );
              }
            }
          }
        }
      ]
    }).compileComponents();

    router = TestBed.inject(Router);

    vi.spyOn(router, 'navigateByUrl')
      .mockResolvedValue(true);

    fixture = TestBed.createComponent(Login);
    component = fixture.componentInstance;

    fixture.detectChanges();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should create the login component', () => {
    expect(component).toBeTruthy();
  });

  it('should require email and password', () => {
    component.onSubmit();

    expect(component.loginForm.invalid).toBe(true);

    expect(
      component.loginForm.controls.email
        .hasError('required')
    ).toBe(true);

    expect(
      component.loginForm.controls.password
        .hasError('required')
    ).toBe(true);

    expect(authMock.login).not.toHaveBeenCalled();
  });

  it('should reject an invalid email', () => {
    component.loginForm.setValue({
      email: 'invalid-email',
      password: 'TestPassword123!'
    });

    component.onSubmit();

    expect(
      component.loginForm.controls.email
        .hasError('email')
    ).toBe(true);

    expect(authMock.login).not.toHaveBeenCalled();
  });

  it('should reject a password exceeding 72 bytes', () => {
    component.loginForm.setValue({
      email: 'test@example.com',
      password: 'a'.repeat(73)
    });

    component.onSubmit();

    expect(
      component.loginForm.controls.password
        .hasError('maxBytes')
    ).toBe(true);

    expect(authMock.login).not.toHaveBeenCalled();
  });

  it('should validate password length using UTF-8 bytes', () => {
    component.loginForm.setValue({
      email: 'test@example.com',
      password: 'أ'.repeat(37)
    });

    component.onSubmit();

    expect(
      component.loginForm.controls.password
        .hasError('maxBytes')
    ).toBe(true);

    expect(authMock.login).not.toHaveBeenCalled();
  });

  it('should submit valid credentials', () => {
    fillValidForm();

    component.onSubmit();

    expect(authMock.login).toHaveBeenCalledWith({
      email: 'test@example.com',
      password: 'TestPassword123!'
    });

    expect(authMock.checkExpiry).toHaveBeenCalled();
  });

  it('should redirect a Backer to campaigns', () => {
    authMock.role.mockReturnValue('Backer');

    fillValidForm();
    component.onSubmit();

    expect(router.navigateByUrl)
      .toHaveBeenCalledWith('/campaigns');
  });

  it('should redirect a CampaignOwner to campaigns', () => {
    authMock.role.mockReturnValue('CampaignOwner');

    fillValidForm();
    component.onSubmit();

    expect(router.navigateByUrl)
      .toHaveBeenCalledWith('/campaigns');
  });

  it('should redirect an Admin to the admin dashboard', () => {
    authMock.role.mockReturnValue('Admin');

    fillValidForm();
    component.onSubmit();

    expect(router.navigateByUrl)
      .toHaveBeenCalledWith('/admin/dashboard');
  });

  it('should keep an Admin on the dashboard when returnUrl is a non-admin page', () => {
    authMock.role.mockReturnValue('Admin');
    returnUrl = '/campaigns/15';

    fillValidForm();
    component.onSubmit();

    expect(router.navigateByUrl)
      .toHaveBeenCalledWith('/admin/dashboard');
  });

  it.each([
    '/admin/users',
    '/admin/campaigns/12/review',
    '/admin/dashboard?tab=kpis',
    '/reports',
    '/reports/financial?from=2026-01-01'
  ])('should send an Admin back to the admin-area returnUrl: %s', adminUrl => {
    authMock.role.mockReturnValue('Admin');
    returnUrl = adminUrl;

    fillValidForm();
    component.onSubmit();

    expect(router.navigateByUrl)
      .toHaveBeenCalledWith(adminUrl);
  });

  it.each([
    '/administrator',
    '/reportsx',
    '/profile',
    '//example.com/admin',
    'https://example.com/admin',
    '/login?returnUrl=/admin/users'
  ])('should not let a non-admin or unsafe returnUrl divert an Admin: %s', otherUrl => {
    authMock.role.mockReturnValue('Admin');
    returnUrl = otherUrl;

    fillValidForm();
    component.onSubmit();

    expect(router.navigateByUrl)
      .toHaveBeenCalledWith('/admin/dashboard');
  });

  it('should not apply the admin-area rule to a Backer', () => {
    authMock.role.mockReturnValue('Backer');
    returnUrl = '/admin/users';

    fillValidForm();
    component.onSubmit();

    // Not diverted anywhere special: the route guard (FE-07) decides later.
    expect(router.navigateByUrl)
      .toHaveBeenCalledWith('/admin/users');
  });

  it('should respect a safe internal return URL', () => {
    returnUrl = '/campaigns/15';

    fillValidForm();
    component.onSubmit();

    expect(router.navigateByUrl)
      .toHaveBeenCalledWith('/campaigns/15');
  });

  it('should preserve PayPal return query parameters', () => {
    returnUrl =
      '/paypal/return?token=ORDER123&PayerID=PAYER456';

    fillValidForm();
    component.onSubmit();

    expect(router.navigateByUrl)
      .toHaveBeenCalledWith(returnUrl);
  });

  it.each([
    'https://example.com',
    '//example.com',
    '/%2Fexample.com',
    '/%252Fexample.com',
    '/\\example.com',
    '/%5Cexample.com',
    '/campaigns/../login',
    '/login',
    '/register',
    '/login?returnUrl=/campaigns'
  ])('should reject unsafe return URL: %s', unsafeUrl => {
    returnUrl = unsafeUrl;

    fillValidForm();
    component.onSubmit();

    expect(router.navigateByUrl)
      .toHaveBeenCalledWith('/campaigns');
  });

  it('should display the backend error message', () => {
    authMock.login.mockReturnValue(
      throwError(() =>
        new HttpErrorResponse({
          status: 401,
          error: {
            detail: 'Invalid email or password.'
          }
        })
      )
    );

    fillValidForm();
    component.onSubmit();

    expect(component.errorMessage()).toBe(
      'Invalid email or password.'
    );

    expect(component.isLoading()).toBe(false);

    expect(router.navigateByUrl)
      .not.toHaveBeenCalled();
  });

  it('should display a deactivated account error', () => {
    authMock.login.mockReturnValue(
      throwError(() =>
        new HttpErrorResponse({
          status: 403,
          error: {
            detail: 'Your account is deactivated.'
          }
        })
      )
    );

    fillValidForm();
    component.onSubmit();

    expect(component.errorMessage()).toBe(
      'Your account is deactivated.'
    );

    expect(router.navigateByUrl)
      .not.toHaveBeenCalled();
  });

  it('should handle network errors', () => {
    authMock.login.mockReturnValue(
      throwError(() =>
        new HttpErrorResponse({
          status: 0
        })
      )
    );

    fillValidForm();
    component.onSubmit();

    expect(component.errorMessage()).toBe(
      'Unable to connect to the server. Please try again.'
    );

    expect(component.isLoading()).toBe(false);
  });

  it('should handle server errors safely', () => {
    authMock.login.mockReturnValue(
      throwError(() =>
        new HttpErrorResponse({
          status: 500,
          error: {
            detail: 'Internal database exception'
          }
        })
      )
    );

    fillValidForm();
    component.onSubmit();

    expect(component.errorMessage()).toBe(
      'A server error occurred. Please try again later.'
    );
  });

  it('should display backend validation errors', () => {
    authMock.login.mockReturnValue(
      throwError(() =>
        new HttpErrorResponse({
          status: 400,
          error: {
            errors: {
              Email: ['Email is invalid.'],
              Password: ['Password is required.']
            }
          }
        })
      )
    );

    fillValidForm();
    component.onSubmit();

    expect(component.errorMessage()).toBe(
      'Email is invalid. Password is required.'
    );
  });

  it('should prevent duplicate login submissions', () => {
    const pending = new Subject<LoginResponse>();

    authMock.login.mockReturnValue(
      pending.asObservable()
    );

    fillValidForm();

    component.onSubmit();

    expect(component.isLoading()).toBe(true);

    component.onSubmit();

    expect(authMock.login).toHaveBeenCalledTimes(1);

    pending.next(createResponse());
    pending.complete();

    expect(component.isLoading()).toBe(false);
  });

  it('should clear the password after successful login', () => {
    fillValidForm();

    component.showPassword.set(true);

    component.onSubmit();

    expect(
      component.loginForm.controls.password.value
    ).toBe('');

    expect(component.showPassword()).toBe(false);
  });

  it('should toggle password visibility', () => {
    expect(component.showPassword()).toBe(false);

    component.togglePassword();

    expect(component.showPassword()).toBe(true);

    component.togglePassword();

    expect(component.showPassword()).toBe(false);
  });

  it('should reject an invalid session after login', () => {
    authMock.isLoggedIn.mockReturnValue(false);

    fillValidForm();
    component.onSubmit();

    expect(component.errorMessage()).toBe(
      'Unable to establish a valid session.'
    );

    expect(router.navigateByUrl)
      .not.toHaveBeenCalled();
  });

  it('should unsubscribe when the component is destroyed', () => {
    const pending = new Subject<LoginResponse>();

    authMock.login.mockReturnValue(
      pending.asObservable()
    );

    fillValidForm();
    component.onSubmit();

    expect(pending.observed).toBe(true);

    fixture.destroy();

    expect(pending.observed).toBe(false);

    pending.next(createResponse());
    pending.complete();

    expect(router.navigateByUrl)
      .not.toHaveBeenCalled();
  });
});