import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';

import {
  HttpTestingController,
  provideHttpClientTesting
} from '@angular/common/http/testing';

import {
  describe,
  it,
  expect,
  beforeEach,
  afterEach,
  vi
} from 'vitest';

import {
  AuthService,
  OwnerUpgradeSessionError
} from './auth.service';

import type {
  LoginResponse,
  OwnerUpgradeResponse,
  RegisterRequest,
  RegisterResponse
} from '../models/auth.models';

import { SKIP_ERROR_TOAST } from '../http/context-tokens';
import { environment } from '../../../environments/environment';

describe('AuthService', () => {

  const storageKey = 'fundrise_session';

  let httpMock: HttpTestingController;

  function createSession(
    overrides: Partial<LoginResponse> = {}
  ): LoginResponse {
    return {
      id: 1,
      fullName: 'Test User',
      email: 'test@example.com',
      role: 'Backer',
      token: 'test-jwt-token',
      expiresAt: new Date(
        Date.now() + 60000
      ).toISOString(),
      ...overrides
    };
  }

  beforeEach(() => {
    vi.useFakeTimers();

    localStorage.removeItem(storageKey);

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting()
      ]
    });

    httpMock = TestBed.inject(
      HttpTestingController
    );
  });

  afterEach(() => {
    httpMock.verify();

    TestBed.resetTestingModule();

    localStorage.removeItem(storageKey);

    vi.clearAllTimers();
    vi.useRealTimers();
  });

  // ==========================================
  // Session initialization and login
  // ==========================================

  it('should start without a session', () => {
    const service = TestBed.inject(AuthService);

    expect(service.session()).toBeNull();
    expect(service.isLoggedIn()).toBe(false);
    expect(service.role()).toBeNull();
    expect(service.token()).toBeNull();
    expect(service.userName()).toBe('');
  });

  it('should login through the API and save the session', () => {
    const service = TestBed.inject(AuthService);

    const credentials = {
      email: 'test@example.com',
      password: 'TestPassword123!'
    };

    const response = createSession();

    service.login(credentials).subscribe(result => {
      expect(result).toEqual(response);
    });

    const request = httpMock.expectOne(
      `${environment.apiUrl}/auth/login`
    );

    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual(credentials);

    request.flush(response);

    expect(service.isLoggedIn()).toBe(true);
    expect(service.session()).toEqual(response);
    expect(service.role()).toBe('Backer');
    expect(service.token()).toBe(response.token);
    expect(service.userName()).toBe(response.fullName);

    const stored = JSON.parse(
      localStorage.getItem(storageKey)!
    );

    expect(stored).toEqual(response);
    expect(stored.password).toBeUndefined();
  });

  it('should restore a valid stored session', () => {
    const response = createSession();

    localStorage.setItem(
      storageKey,
      JSON.stringify(response)
    );

    const service = TestBed.inject(AuthService);

    expect(service.isLoggedIn()).toBe(true);
    expect(service.session()).toEqual(response);
  });

  it('should reject an expired stored session', () => {
    const response = createSession({
      expiresAt: new Date(
        Date.now() - 1000
      ).toISOString()
    });

    localStorage.setItem(
      storageKey,
      JSON.stringify(response)
    );

    const service = TestBed.inject(AuthService);

    expect(service.isLoggedIn()).toBe(false);
    expect(service.session()).toBeNull();
    expect(localStorage.getItem(storageKey)).toBeNull();
  });

  it('should handle malformed stored JSON', () => {
    localStorage.setItem(
      storageKey,
      'invalid-json'
    );

    const service = TestBed.inject(AuthService);

    expect(service.isLoggedIn()).toBe(false);
    expect(service.session()).toBeNull();
    expect(localStorage.getItem(storageKey)).toBeNull();
  });

  it('should reject an invalid stored role', () => {
    localStorage.setItem(
      storageKey,
      JSON.stringify({
        ...createSession(),
        role: 'InvalidRole'
      })
    );

    const service = TestBed.inject(AuthService);

    expect(service.isLoggedIn()).toBe(false);
    expect(service.role()).toBeNull();
    expect(localStorage.getItem(storageKey)).toBeNull();
  });

  it('should support all valid roles', () => {
    const service = TestBed.inject(AuthService);

    const roles = [
      'Admin',
      'CampaignOwner',
      'Backer'
    ] as const;

    for (const role of roles) {
      service.saveSession(
        createSession({ role })
      );

      expect(service.isLoggedIn()).toBe(true);
      expect(service.role()).toBe(role);
      expect(service.getRole()).toBe(role);
    }
  });

  // ==========================================
  // Logout and expiry
  // ==========================================

  it('should clear the session on logout', () => {
    const service = TestBed.inject(AuthService);

    service.saveSession(createSession());
    service.logout();

    expect(service.session()).toBeNull();
    expect(service.isLoggedIn()).toBe(false);
    expect(service.role()).toBeNull();
    expect(service.token()).toBeNull();
    expect(service.userName()).toBe('');
    expect(localStorage.getItem(storageKey)).toBeNull();
  });

  it('should automatically logout when the session expires', () => {
    const service = TestBed.inject(AuthService);

    service.saveSession(
      createSession({
        expiresAt: new Date(
          Date.now() + 5000
        ).toISOString()
      })
    );

    expect(service.isLoggedIn()).toBe(true);

    vi.advanceTimersByTime(5000);

    expect(service.isLoggedIn()).toBe(false);
    expect(service.session()).toBeNull();
    expect(service.token()).toBeNull();
    expect(localStorage.getItem(storageKey)).toBeNull();
  });

  it('should detect expiry when the window regains focus', () => {
    const service = TestBed.inject(AuthService);

    service.saveSession(createSession());

    expect(service.isLoggedIn()).toBe(true);

    vi.setSystemTime(Date.now() + 120000);

    window.dispatchEvent(new Event('focus'));

    expect(service.isLoggedIn()).toBe(false);
    expect(service.session()).toBeNull();
  });

  // ==========================================
  // Owner role upgrade
  // ==========================================

  it('should preserve user details after owner upgrade', () => {
    const service = TestBed.inject(AuthService);
    const original = createSession();

    service.saveSession(original);

    const upgrade: OwnerUpgradeResponse = {
      id: original.id,
      role: 'CampaignOwner',
      ownerRoleGrantedAt: new Date().toISOString(),
      token: 'new-owner-token',
      expiresAt: new Date(
        Date.now() + 120000
      ).toISOString()
    };

    service.saveSession(upgrade);

    expect(service.role()).toBe('CampaignOwner');
    expect(service.token()).toBe(upgrade.token);

    expect(service.session()?.fullName)
      .toBe(original.fullName);

    expect(service.session()?.email)
      .toBe(original.email);

    expect(service.session()?.expiresAt)
      .toBe(upgrade.expiresAt);

    expect(
      JSON.parse(localStorage.getItem(storageKey)!)
    ).toEqual(service.session());
  });

  it('should ignore an owner upgrade for another user', () => {
    const service = TestBed.inject(AuthService);
    const original = createSession();

    service.saveSession(original);

    const warn = vi
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);

    const saved = service.saveSession({
      id: 999,
      role: 'CampaignOwner',
      ownerRoleGrantedAt: new Date().toISOString(),
      token: 'another-user-token',
      expiresAt: new Date(
        Date.now() + 120000
      ).toISOString()
    });

    expect(saved).toBe(false);
    expect(service.session()).toEqual(original);
    expect(service.role()).toBe('Backer');
    expect(warn).toHaveBeenCalledTimes(1);

    const message = String(warn.mock.calls[0][0]);

    expect(message).toContain('999');
    expect(message).toContain(String(original.id));
    expect(message).not.toContain('another-user-token');
    expect(message).not.toContain(original.token);

    warn.mockRestore();
  });

  it('should warn and ignore an owner upgrade when nobody is logged in', () => {
    const service = TestBed.inject(AuthService);

    const warn = vi
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);

    const saved = service.saveSession({
      id: 1,
      role: 'CampaignOwner',
      ownerRoleGrantedAt: new Date().toISOString(),
      token: 'orphan-token',
      expiresAt: new Date(
        Date.now() + 120000
      ).toISOString()
    });

    expect(saved).toBe(false);
    expect(service.session()).toBeNull();
    expect(localStorage.getItem(storageKey)).toBeNull();
    expect(warn).toHaveBeenCalledTimes(1);

    warn.mockRestore();
  });

  it('should return true when a session is saved', () => {
    const service = TestBed.inject(AuthService);

    expect(
      service.saveSession(createSession())
    ).toBe(true);
  });

  it('should cancel the previous expiry timer after renewal', () => {
    const service = TestBed.inject(AuthService);

    service.saveSession(
      createSession({
        expiresAt: new Date(
          Date.now() + 5000
        ).toISOString()
      })
    );

    service.saveSession(
      createSession({
        expiresAt: new Date(
          Date.now() + 20000
        ).toISOString()
      })
    );

    vi.advanceTimersByTime(5000);

    expect(service.isLoggedIn()).toBe(true);

    vi.advanceTimersByTime(15000);

    expect(service.isLoggedIn()).toBe(false);
  });

  // ==========================================
  // Login errors and storage safety
  // ==========================================

  it('should not create a session after failed login', () => {
    const service = TestBed.inject(AuthService);

    service.login({
      email: 'test@example.com',
      password: 'wrong-password'
    }).subscribe({
      next: () => {
        throw new Error('Expected login to fail');
      },
      error: error => {
        expect(error.status).toBe(401);
      }
    });

    const request = httpMock.expectOne(
      `${environment.apiUrl}/auth/login`
    );

    request.flush(
      { detail: 'Invalid email or password.' },
      {
        status: 401,
        statusText: 'Unauthorized'
      }
    );

    expect(service.isLoggedIn()).toBe(false);
    expect(service.session()).toBeNull();
    expect(localStorage.getItem(storageKey)).toBeNull();
  });

  it('should store only expected session fields', () => {
    const service = TestBed.inject(AuthService);

    const response = {
      ...createSession(),
      password: 'should-not-be-stored',
      extraField: 'unexpected'
    };

    service.saveSession(response);

    const stored = JSON.parse(
      localStorage.getItem(storageKey)!
    );

    expect(stored.password).toBeUndefined();
    expect(stored.extraField).toBeUndefined();
  });

  // ==========================================
  // Expiry events and stale session protection
  // ==========================================

  it('should report logged out after expiresAt even if no timer or focus event ran', () => {
    const service = TestBed.inject(AuthService);

    service.saveSession(createSession());

    expect(service.isLoggedIn()).toBe(true);

    vi.setSystemTime(Date.now() + 120000);

    expect(service.isLoggedIn()).toBe(false);
    expect(service.role()).toBeNull();
    expect(service.token()).toBeNull();
    expect(service.userName()).toBe('');
  });

  it('should emit sessionExpired once when the timer expires an active session', () => {
    const service = TestBed.inject(AuthService);
    const expired = vi.fn();

    service.sessionExpired.subscribe(expired);

    service.saveSession(
      createSession({
        expiresAt: new Date(
          Date.now() + 5000
        ).toISOString()
      })
    );

    vi.advanceTimersByTime(5000);

    expect(expired).toHaveBeenCalledTimes(1);
    expect(service.session()).toBeNull();

    vi.advanceTimersByTime(60000);

    expect(expired).toHaveBeenCalledTimes(1);
  });

  it('should emit sessionExpired when expiry is detected on focus', () => {
    const service = TestBed.inject(AuthService);
    const expired = vi.fn();

    service.sessionExpired.subscribe(expired);
    service.saveSession(createSession());

    vi.setSystemTime(Date.now() + 120000);

    window.dispatchEvent(new Event('focus'));

    expect(expired).toHaveBeenCalledTimes(1);
  });

  it('should not emit sessionExpired on a manual logout', () => {
    const service = TestBed.inject(AuthService);
    const expired = vi.fn();

    service.sessionExpired.subscribe(expired);
    service.saveSession(createSession());

    service.logout();

    vi.advanceTimersByTime(120000);

    expect(expired).not.toHaveBeenCalled();
  });

  it('should not emit sessionExpired for an expired session found in storage at startup', () => {
    localStorage.setItem(
      storageKey,
      JSON.stringify(
        createSession({
          expiresAt: new Date(
            Date.now() - 1000
          ).toISOString()
        })
      )
    );

    const service = TestBed.inject(AuthService);
    const expired = vi.fn();

    service.sessionExpired.subscribe(expired);

    expect(service.session()).toBeNull();
    expect(expired).not.toHaveBeenCalled();
    expect(localStorage.getItem(storageKey)).toBeNull();
  });

  // ==========================================
  // Cross-tab synchronization
  // ==========================================

  it('should log out this tab when another tab logs out', () => {
    const service = TestBed.inject(AuthService);
    const expired = vi.fn();

    service.sessionExpired.subscribe(expired);

    service.saveSession(createSession());

    localStorage.removeItem(storageKey);

    window.dispatchEvent(
      new StorageEvent('storage', {
        key: storageKey,
        newValue: null
      })
    );

    expect(service.session()).toBeNull();
    expect(service.isLoggedIn()).toBe(false);
    expect(expired).not.toHaveBeenCalled();
  });

  it('should log out this tab when another tab clears all storage', () => {
    const service = TestBed.inject(AuthService);

    service.saveSession(createSession());

    localStorage.clear();

    window.dispatchEvent(
      new StorageEvent('storage', {
        key: null
      })
    );

    expect(service.session()).toBeNull();
  });

  it('should adopt a session written by another tab without writing storage back', () => {
    const service = TestBed.inject(AuthService);

    expect(service.session()).toBeNull();

    const other = createSession({
      id: 7,
      role: 'CampaignOwner',
      token: 'other-tab-token'
    });

    localStorage.setItem(
      storageKey,
      JSON.stringify(other)
    );

    const setItem = vi.spyOn(
      Storage.prototype,
      'setItem'
    );

    window.dispatchEvent(
      new StorageEvent('storage', {
        key: storageKey,
        newValue: JSON.stringify(other)
      })
    );

    expect(service.session()).toEqual(other);
    expect(service.role()).toBe('CampaignOwner');
    expect(setItem).not.toHaveBeenCalled();

    setItem.mockRestore();
  });

  it('should pick up an owner upgrade done in another tab', () => {
    const service = TestBed.inject(AuthService);
    const original = createSession();

    service.saveSession(original);

    const upgraded = {
      ...original,
      role: 'CampaignOwner' as const,
      token: 'upgraded-token'
    };

    localStorage.setItem(
      storageKey,
      JSON.stringify(upgraded)
    );

    window.dispatchEvent(
      new StorageEvent('storage', {
        key: storageKey,
        newValue: JSON.stringify(upgraded)
      })
    );

    expect(service.role()).toBe('CampaignOwner');
    expect(service.token()).toBe('upgraded-token');
  });

  it('should ignore storage events for other keys', () => {
    const service = TestBed.inject(AuthService);

    service.saveSession(createSession());

    localStorage.removeItem(storageKey);

    window.dispatchEvent(
      new StorageEvent('storage', {
        key: 'something_else'
      })
    );

    expect(service.isLoggedIn()).toBe(true);
  });

  it('should log out when another tab stores corrupt data', () => {
    const service = TestBed.inject(AuthService);

    service.saveSession(createSession());

    localStorage.setItem(storageKey, '{not json');

    window.dispatchEvent(
      new StorageEvent('storage', {
        key: storageKey
      })
    );

    expect(service.isLoggedIn()).toBe(false);
    expect(service.session()).toBeNull();
  });

  it('should stop listening to storage events after the service is destroyed', () => {
    const service = TestBed.inject(AuthService);

    service.saveSession(createSession());

    TestBed.resetTestingModule();

    localStorage.removeItem(storageKey);

    window.dispatchEvent(
      new StorageEvent('storage', {
        key: storageKey
      })
    );

    expect(service.session()).not.toBeNull();
  });

  // ==========================================
  // Registration — FE-11
  // ==========================================

  const registration: RegisterRequest = {
    fullName: 'Test Backer',
    email: 'register@example.com',
    phoneNumber: '0791234567',
    password: 'Test@12345'
  };

  const registered: RegisterResponse = {
    id: 42,
    fullName: registration.fullName,
    email: registration.email,
    phoneNumber: registration.phoneNumber,
    role: 'Backer',
    createdAt: '2026-12-16T00:00:00Z'
  };

  it('should register through the API without creating a session', () => {
    const service = TestBed.inject(AuthService);
    const next = vi.fn();

    service.register(registration).subscribe(next);

    const request = httpMock.expectOne(
      `${environment.apiUrl}/auth/register`
    );

    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual(registration);

    expect(
      request.request.context.get(SKIP_ERROR_TOAST)
    ).toBe(true);

    request.flush(registered, {
      status: 201,
      statusText: 'Created'
    });

    expect(next).toHaveBeenCalledWith(registered);
    expect(service.session()).toBeNull();
    expect(service.isLoggedIn()).toBe(false);
    expect(service.token()).toBeNull();
    expect(localStorage.getItem(storageKey)).toBeNull();

    httpMock.expectNone(
      `${environment.apiUrl}/auth/login`
    );
  });

  it('should propagate duplicate email errors without creating a session', () => {
    const service = TestBed.inject(AuthService);

    const next = vi.fn();
    const error = vi.fn();

    service.register(registration).subscribe({
      next,
      error
    });

    httpMock.expectOne(
      `${environment.apiUrl}/auth/register`
    ).flush(
      { detail: 'Email already exists.' },
      {
        status: 409,
        statusText: 'Conflict'
      }
    );

    expect(next).not.toHaveBeenCalled();

    expect(error).toHaveBeenCalledWith(
      expect.objectContaining({
        status: 409,
        error: {
          detail: 'Email already exists.'
        }
      })
    );

    expect(service.session()).toBeNull();
    expect(localStorage.getItem(storageKey)).toBeNull();
  });

  it('should not overwrite an existing session during registration', () => {
    const service = TestBed.inject(AuthService);
    const original = createSession();

    service.saveSession(original);
    service.register(registration).subscribe();

    httpMock.expectOne(
      `${environment.apiUrl}/auth/register`
    ).flush(
      registered,
      {
        status: 201,
        statusText: 'Created'
      }
    );

    expect(service.session()).toEqual(original);

    expect(
      JSON.parse(localStorage.getItem(storageKey)!)
    ).toEqual(original);
  });

  // ==========================================
  // FR-05: Profile session synchronization
  // ==========================================

  it('should synchronize profile name without changing the credentials or role', () => {
    const service = TestBed.inject(AuthService);
    const original = createSession();

    service.saveSession(original);

    const result = service.updateProfileName(
      original.id,
      'Updated User'
    );

    expect(result).toBe(true);

    const updated = {
      ...original,
      fullName: 'Updated User'
    };

    expect(service.session()).toEqual(updated);
    expect(service.userName()).toBe('Updated User');

    expect(
      JSON.parse(localStorage.getItem(storageKey)!)
    ).toEqual(updated);
  });

  it('should not synchronize a different user or blank name', () => {
    const service = TestBed.inject(AuthService);
    const original = createSession();

    service.saveSession(original);

    expect(
      service.updateProfileName(
        original.id + 1,
        'Other User'
      )
    ).toBe(false);

    expect(
      service.updateProfileName(
        original.id,
        '   '
      )
    ).toBe(false);

    expect(service.session()).toEqual(original);

    expect(
      JSON.parse(localStorage.getItem(storageKey)!)
    ).toEqual(original);
  });

  it('should not create a session from profile data when logged out', () => {
    const service = TestBed.inject(AuthService);

    const result = service.updateProfileName(
      1,
      'Updated User'
    );

    expect(result).toBe(false);
    expect(service.session()).toBeNull();
    expect(localStorage.getItem(storageKey)).toBeNull();
  });

  it('should not synchronize an expired session', () => {
    const service = TestBed.inject(AuthService);
    const original = createSession();

    service.saveSession(original);

    vi.advanceTimersByTime(61000);

    expect(
      service.updateProfileName(
        original.id,
        'Updated User'
      )
    ).toBe(false);

    expect(service.session()).toBeNull();
    expect(localStorage.getItem(storageKey)).toBeNull();
  });

  // ==========================================
  // FR-05: Centralized Owner request
  // ==========================================

  describe('requestOwner', () => {

    const url =
      `${environment.apiUrl}/auth/request-owner`;

    function upgrade(
      overrides: Partial<OwnerUpgradeResponse> = {}
    ): OwnerUpgradeResponse {
      return {
        id: 1,
        role: 'CampaignOwner',
        ownerRoleGrantedAt: new Date().toISOString(),
        token: 'new-owner-token',
        expiresAt: new Date(
          Date.now() + 120000
        ).toISOString(),
        ...overrides,
      };
    }

    it('should POST the request and save the upgraded session before emitting success', () => {
      const service = TestBed.inject(AuthService);
      const original = createSession();

      service.saveSession(original);

      const response = upgrade();

      const next = vi.fn((value: OwnerUpgradeResponse) => {
        expect(value).toEqual(response);

        expect(service.session()).toEqual({
          ...original,
          role: response.role,
          token: response.token,
          expiresAt: response.expiresAt,
        });

        expect(
          JSON.parse(localStorage.getItem(storageKey)!)
        ).toEqual(service.session());
      });

      service.requestOwner().subscribe({ next });

      const req = httpMock.expectOne(url);

      expect(req.request.method).toBe('POST');
      expect(req.request.body).toBeNull();
      expect(req.request.context.get(SKIP_ERROR_TOAST)).toBe(true);

      expect(service.session()).toEqual(original);
      expect(next).not.toHaveBeenCalled();

      req.flush(response);

      expect(next).toHaveBeenCalledTimes(1);
    });

    it('should preserve identity even when the response contains unexpected login fields', () => {
      const service = TestBed.inject(AuthService);

      service.saveSession(createSession());

      service.requestOwner().subscribe();

      httpMock.expectOne(url).flush({
        ...upgrade(),
        fullName: 'Unexpected Name',
        email: 'unexpected@example.com',
      });

      expect(service.userName()).toBe('Test User');

      expect(service.session()?.email)
        .toBe('test@example.com');

      expect(service.role()).toBe('CampaignOwner');
    });

    it('should propagate a forbidden response without changing the session', () => {
      const service = TestBed.inject(AuthService);
      const original = createSession();

      service.saveSession(original);

      const next = vi.fn();
      const error = vi.fn();

      const problem = {
        detail: 'Only Backers can request the Campaign Owner role.'
      };

      service.requestOwner().subscribe({ next, error });

      httpMock.expectOne(url).flush(problem, {
        status: 403,
        statusText: 'Forbidden',
      });

      expect(error).toHaveBeenCalledWith(
        expect.objectContaining({
          status: 403,
          error: problem,
        })
      );

      expect(next).not.toHaveBeenCalled();
      expect(service.session()).toEqual(original);
    });

    it.each(['Admin', 'CampaignOwner'] as const)(
      'should not send an upgrade request for %s',
      role => {
        const service = TestBed.inject(AuthService);
        const original = createSession({ role });

        service.saveSession(original);

        const error = vi.fn();

        service.requestOwner().subscribe({ error });

        httpMock.expectNone(url);

        expect(error).toHaveBeenCalledWith(
          expect.any(OwnerUpgradeSessionError)
        );

        expect(service.session()).toEqual(original);
      },
    );

    it('should not send a request without an active session', () => {
      const service = TestBed.inject(AuthService);

      const error = vi.fn();

      service.requestOwner().subscribe({ error });

      httpMock.expectNone(url);

      expect(error).toHaveBeenCalledWith(
        expect.any(OwnerUpgradeSessionError)
      );
    });

    it.each([
      { id: 99 },
      { role: 'Backer' as const },
      { role: 'Admin' as const },
      { token: '   ' },
      { expiresAt: 'invalid-date' },
      { expiresAt: '2000-01-01T00:00:00Z' },
    ])(
      'should reject invalid upgrade fields %j without replacing the session',
      overrides => {
        const service = TestBed.inject(AuthService);
        const original = createSession();

        service.saveSession(original);

        const next = vi.fn();
        const error = vi.fn();

        service.requestOwner().subscribe({ next, error });

        httpMock.expectOne(url).flush(
          upgrade(overrides)
        );

        expect(error).toHaveBeenCalledWith(
          expect.any(OwnerUpgradeSessionError)
        );

        expect(next).not.toHaveBeenCalled();
        expect(service.session()).toEqual(original);

        expect(
          JSON.parse(localStorage.getItem(storageKey)!)
        ).toEqual(original);
      }
    );

    it('should reject an empty upgrade response', () => {
      const service = TestBed.inject(AuthService);
      const original = createSession();

      service.saveSession(original);

      const next = vi.fn();
      const error = vi.fn();

      service.requestOwner().subscribe({ next, error });

      httpMock.expectOne(url).flush(null);

      expect(error).toHaveBeenCalledWith(
        expect.any(OwnerUpgradeSessionError)
      );

      expect(next).not.toHaveBeenCalled();
      expect(service.session()).toEqual(original);
    });

    it.each([
      'logout',
      'other account',
      'new token',
      'expired'
    ] as const)(
      'should reject a delayed upgrade after %s',
      change => {
        const service = TestBed.inject(AuthService);

        service.saveSession(createSession());

        const next = vi.fn();
        const error = vi.fn();

        service.requestOwner().subscribe({ next, error });

        const req = httpMock.expectOne(url);

        if (change === 'logout') {

          service.logout();

        } else if (change === 'other account') {

          service.saveSession(
            createSession({
              id: 2,
              token: 'different-user'
            })
          );

        } else if (change === 'new token') {

          service.saveSession(
            createSession({
              token: 'refreshed-token'
            })
          );

        } else {

          vi.advanceTimersByTime(60000);

        }

        const current = service.session();

        req.flush(upgrade());

        expect(error).toHaveBeenCalledWith(
          expect.any(OwnerUpgradeSessionError)
        );

        expect(error.mock.calls[0][0].message)
          .toContain('session changed');

        expect(next).not.toHaveBeenCalled();
        expect(service.session()).toEqual(current);
      },
    );

    it('should keep a profile name updated while the request is pending', () => {
      const service = TestBed.inject(AuthService);

      service.saveSession(createSession());

      service.requestOwner().subscribe();

      const req = httpMock.expectOne(url);

      service.updateProfileName(1, 'Updated Name');

      req.flush(upgrade());

      expect(service.userName()).toBe('Updated Name');
      expect(service.role()).toBe('CampaignOwner');
    });

    it('should not report success if saving the session fails', () => {
      const service = TestBed.inject(AuthService);
      const original = createSession();

      service.saveSession(original);

      const save = vi
        .spyOn(service, 'saveSession')
        .mockReturnValue(false);

      const next = vi.fn();
      const error = vi.fn();

      service.requestOwner().subscribe({ next, error });

      httpMock.expectOne(url).flush(upgrade());

      expect(save).toHaveBeenCalledTimes(1);

      expect(error).toHaveBeenCalledWith(
        expect.any(OwnerUpgradeSessionError)
      );

      expect(error.mock.calls[0][0].message)
        .toContain('Unable to update your session');

      expect(next).not.toHaveBeenCalled();
      expect(service.session()).toEqual(original);

      save.mockRestore();
    });

  });

});